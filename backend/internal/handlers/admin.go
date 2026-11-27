package handlers

import (
	"encoding/json"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"delizio-manga-backend/internal/gdrive"
	"github.com/go-chi/chi/v5"
)

var nonAlnumRegex = regexp.MustCompile(`[^a-z0-9]+`)

func slugify(title string) string {
	s := strings.ToLower(strings.TrimSpace(title))
	s = nonAlnumRegex.ReplaceAllString(s, "-")
	return strings.Trim(s, "-")
}

func (s *Server) AdminListManga(w http.ResponseWriter, r *http.Request) {
	rows, err := s.Pool.Query(r.Context(), `
		SELECT m.id, m.slug, m.title, m.status, m.cover_url,
		       COALESCE((SELECT MAX(c.chapter_number)::float8 FROM chapters c WHERE c.manga_id = m.id), 0) AS max_chapter
		FROM manga m
		ORDER BY m.updated_at DESC
	`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list manga")
		return
	}
	defer rows.Close()

	type item struct {
		ID         int64   `json:"id"`
		Slug       string  `json:"slug"`
		Title      string  `json:"title"`
		Status     string  `json:"status"`
		CoverURL   string  `json:"cover_url"`
		MaxChapter float64 `json:"max_chapter"`
	}
	items := []item{}
	for rows.Next() {
		var m item
		if err := rows.Scan(&m.ID, &m.Slug, &m.Title, &m.Status, &m.CoverURL, &m.MaxChapter); err != nil {
			writeError(w, http.StatusInternalServerError, "scan error")
			return
		}
		items = append(items, m)
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"items": items})
}

func (s *Server) AdminCreateManga(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Title    string `json:"title"`
		Slug     string `json:"slug"`
		Synopsis string `json:"synopsis"`
		Status   string `json:"status"`
		CoverURL string `json:"cover_url"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Title) == "" {
		writeError(w, http.StatusBadRequest, "title is required")
		return
	}
	slug := strings.TrimSpace(req.Slug)
	if slug == "" {
		slug = slugify(req.Title)
	}
	status := req.Status
	if status == "" {
		status = "ongoing"
	}

	var id int64
	err := s.Pool.QueryRow(r.Context(), `
		INSERT INTO manga (slug, title, synopsis, status, cover_url)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id
	`, slug, strings.TrimSpace(req.Title), req.Synopsis, status, req.CoverURL).Scan(&id)
	if err != nil {
		writeError(w, http.StatusConflict, "failed to create manga (slug may already exist)")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]interface{}{
		"id":     id,
		"slug":   slug,
		"title":  req.Title,
		"status": status,
	})
}

func (s *Server) AdminUpdateManga(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid manga id")
		return
	}
	var req struct {
		Title    *string `json:"title"`
		Synopsis *string `json:"synopsis"`
		Status   *string `json:"status"`
		CoverURL *string `json:"cover_url"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid payload")
		return
	}

	_, err = s.Pool.Exec(r.Context(), `
		UPDATE manga
		SET title = COALESCE($2, title),
		    synopsis = COALESCE($3, synopsis),
		    status = COALESCE($4, status),
		    cover_url = COALESCE($5, cover_url),
		    updated_at = NOW()
		WHERE id = $1
	`, id, req.Title, req.Synopsis, req.Status, req.CoverURL)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update manga")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

func (s *Server) AdminImportGDriveChapter(w http.ResponseWriter, r *http.Request) {
	mangaID, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid manga id")
		return
	}

	var req struct {
		ChapterNumber float64 `json:"chapter_number"`
		Title         string  `json:"title"`
		GDriveURL     string  `json:"gdrive_url"`
		AutoPublish   *bool   `json:"auto_publish"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.ChapterNumber <= 0 {
		writeError(w, http.StatusBadRequest, "valid chapter_number and gdrive_url are required")
		return
	}

	folderID, err := gdrive.ExtractFolderID(req.GDriveURL)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if s.GDrive == nil {
		writeError(w, http.StatusServiceUnavailable, "Google Drive API is not configured on backend")
		return
	}

	files, err := s.GDrive.ListImages(r.Context(), folderID)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	autoPublish := true
	if req.AutoPublish != nil {
		autoPublish = *req.AutoPublish
	}

	var jobID string
	err = s.Pool.QueryRow(r.Context(), `
		INSERT INTO import_jobs (manga_id, chapter_number, chapter_title, gdrive_folder_id, auto_publish, status, total_files)
		VALUES ($1, $2, $3, $4, $5, 'queued', $6)
		RETURNING id::text
	`, mangaID, req.ChapterNumber, req.Title, folderID, autoPublish, len(files)).Scan(&jobID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to queue import job")
		return
	}

	s.Importer.StartJob(jobID, mangaID, req.ChapterNumber, req.Title, folderID, autoPublish, files)

	writeJSON(w, http.StatusAccepted, map[string]interface{}{
		"job_id":      jobID,
		"total_files": len(files),
		"status":      "queued",
	})
}

func (s *Server) AdminGetImportJob(w http.ResponseWriter, r *http.Request) {
	jobID := chi.URLParam(r, "jobId")
	var status, errMsg string
	var total, processed int
	var chapterID *int64
	err := s.Pool.QueryRow(r.Context(), `
		SELECT status, total_files, processed_files, error_message, chapter_id
		FROM import_jobs WHERE id = $1
	`, jobID).Scan(&status, &total, &processed, &errMsg, &chapterID)
	if err != nil {
		writeError(w, http.StatusNotFound, "import job not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"job_id":          jobID,
		"status":          status,
		"total_files":     total,
		"processed_files": processed,
		"error_message":   errMsg,
		"chapter_id":      chapterID,
	})
}

func (s *Server) AdminUpdateChapter(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid chapter id")
		return
	}
	var req struct {
		Title  *string `json:"title"`
		Status *string `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid payload")
		return
	}
	_, err = s.Pool.Exec(r.Context(), `
		UPDATE chapters
		SET title = COALESCE($2, title),
		    status = COALESCE($3, status)
		WHERE id = $1
	`, id, req.Title, req.Status)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update chapter")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}
