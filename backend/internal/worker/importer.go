package worker

import (
	"bytes"
	"context"
	"fmt"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"log"
	"sync"
	"sync/atomic"

	"delizio-manga-backend/internal/gdrive"
	"delizio-manga-backend/internal/storage"
	"github.com/jackc/pgx/v5/pgxpool"
	_ "golang.org/x/image/webp"
)

// Importer runs background Google Drive -> R2/S3 chapter import jobs.
type Importer struct {
	pool   *pgxpool.Pool
	gdrive *gdrive.Client
	r2     *storage.R2Storage
}

func NewImporter(pool *pgxpool.Pool, gd *gdrive.Client, r2 *storage.R2Storage) *Importer {
	return &Importer{pool: pool, gdrive: gd, r2: r2}
}

type uploadedPage struct {
	PageNumber int
	ImageKey   string
	ImageURL   string
	Width      int
	Height     int
}

// StartJob launches the import job asynchronously and returns immediately.
func (imp *Importer) StartJob(jobID string, mangaID int64, chapterNumber float64, chapterTitle, folderID string, autoPublish bool, files []gdrive.ImageFile) {
	go func() {
		ctx := context.Background()
		if err := imp.run(ctx, jobID, mangaID, chapterNumber, chapterTitle, folderID, autoPublish, files); err != nil {
			log.Printf("[importer] job %s failed: %v", jobID, err)
			_, _ = imp.pool.Exec(ctx, `
				UPDATE import_jobs
				SET status = 'failed', error_message = $2, updated_at = NOW()
				WHERE id = $1
			`, jobID, err.Error())
		}
	}()
}

func (imp *Importer) run(ctx context.Context, jobID string, mangaID int64, chapterNumber float64, chapterTitle, folderID string, autoPublish bool, files []gdrive.ImageFile) error {
	if imp.gdrive == nil || imp.r2 == nil {
		return fmt.Errorf("Google Drive or S3/R2 client is not configured")
	}

	// Create chapter in draft state first so we have a stable chapter_id for R2 object paths.
	var chapterID int64
	err := imp.pool.QueryRow(ctx, `
		INSERT INTO chapters (manga_id, chapter_number, title, status)
		VALUES ($1, $2, $3, 'draft')
		ON CONFLICT (manga_id, chapter_number)
		DO UPDATE SET title = EXCLUDED.title
		RETURNING id
	`, mangaID, chapterNumber, chapterTitle).Scan(&chapterID)
	if err != nil {
		return fmt.Errorf("create draft chapter: %w", err)
	}

	_, err = imp.pool.Exec(ctx, `
		UPDATE import_jobs
		SET status = 'processing', chapter_id = $2, total_files = $3, updated_at = NOW()
		WHERE id = $1
	`, jobID, chapterID, len(files))
	if err != nil {
		return err
	}

	results := make([]uploadedPage, len(files))
	var processed atomic.Int32
	sem := make(chan struct{}, 4) // 4 concurrent downloads/uploads
	var wg sync.WaitGroup
	var firstErr error
	var errMu sync.Mutex

	for idx, f := range files {
		wg.Add(1)
		go func(i int, file gdrive.ImageFile) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()

			data, err := imp.gdrive.DownloadFile(ctx, file.ID)
			if err != nil {
				errMu.Lock()
				if firstErr == nil {
					firstErr = fmt.Errorf("download %s: %w", file.Name, err)
				}
				errMu.Unlock()
				return
			}

			w, h := decodeDimensions(data)
			ext := extensionForMime(file.MimeType)
			pageNum := i + 1
			key := fmt.Sprintf("manga/%d/chapters/%d/%03d.%s", mangaID, chapterID, pageNum, ext)

			url, err := imp.r2.UploadObject(ctx, key, file.MimeType, data)
			if err != nil {
				errMu.Lock()
				if firstErr == nil {
					firstErr = fmt.Errorf("upload %s to R2: %w", file.Name, err)
				}
				errMu.Unlock()
				return
			}

			results[i] = uploadedPage{
				PageNumber: pageNum,
				ImageKey:   key,
				ImageURL:   url,
				Width:      w,
				Height:     h,
			}

			done := processed.Add(1)
			_, _ = imp.pool.Exec(ctx, `
				UPDATE import_jobs SET processed_files = $2, updated_at = NOW() WHERE id = $1
			`, jobID, done)
		}(idx, f)
	}

	wg.Wait()
	if firstErr != nil {
		return firstErr
	}

	// Atomic commit of all pages + chapter publish status.
	tx, err := imp.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, `DELETE FROM pages WHERE chapter_id = $1`, chapterID); err != nil {
		return err
	}

	for _, p := range results {
		if _, err := tx.Exec(ctx, `
			INSERT INTO pages (chapter_id, page_number, image_key, image_url, width, height)
			VALUES ($1, $2, $3, $4, $5, $6)
		`, chapterID, p.PageNumber, p.ImageKey, p.ImageURL, p.Width, p.Height); err != nil {
			return err
		}
	}

	targetStatus := "draft"
	if autoPublish {
		targetStatus = "published"
	}
	if _, err := tx.Exec(ctx, `UPDATE chapters SET status = $2 WHERE id = $1`, chapterID, targetStatus); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE manga SET updated_at = NOW() WHERE id = $1`, mangaID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `
		UPDATE import_jobs
		SET status = 'completed', processed_files = $2, updated_at = NOW()
		WHERE id = $1
	`, jobID, len(results)); err != nil {
		return err
	}

	return tx.Commit(ctx)
}

func decodeDimensions(data []byte) (int, int) {
	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return 0, 0
	}
	return cfg.Width, cfg.Height
}

func extensionForMime(mime string) string {
	switch mime {
	case "image/webp":
		return "webp"
	case "image/png":
		return "png"
	default:
		return "jpg"
	}
}
