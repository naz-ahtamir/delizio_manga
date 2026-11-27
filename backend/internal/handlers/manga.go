package handlers

import (
	"net/http"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"
)

type MangaSummary struct {
	ID            int64   `json:"id"`
	Slug          string  `json:"slug"`
	Title         string  `json:"title"`
	Status        string  `json:"status"`
	CoverURL      string  `json:"cover_url"`
	LatestChapter *string `json:"latest_chapter,omitempty"`
}

type ChapterSummary struct {
	ID            int64  `json:"id"`
	ChapterNumber string `json:"chapter_number"`
	Title         string `json:"title"`
	CreatedAt     string `json:"created_at"`
}

type MangaDetail struct {
	ID       int64            `json:"id"`
	Slug     string           `json:"slug"`
	Title    string           `json:"title"`
	Synopsis string           `json:"synopsis"`
	Status   string           `json:"status"`
	CoverURL string           `json:"cover_url"`
	Chapters []ChapterSummary `json:"chapters"`
}

type PageItem struct {
	PageNumber int    `json:"page_number"`
	ImageURL   string `json:"image_url"`
	Width      int    `json:"width"`
	Height     int    `json:"height"`
}

type ChapterReaderResponse struct {
	MangaID       int64      `json:"manga_id"`
	MangaSlug     string     `json:"manga_slug"`
	MangaTitle    string     `json:"manga_title"`
	ChapterID     int64      `json:"chapter_id"`
	ChapterNumber string     `json:"chapter_number"`
	ChapterTitle  string     `json:"chapter_title"`
	PrevChapter   *string    `json:"prev_chapter"`
	NextChapter   *string    `json:"next_chapter"`
	Pages         []PageItem `json:"pages"`
}

func (s *Server) ListManga(w http.ResponseWriter, r *http.Request) {
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	status := strings.TrimSpace(r.URL.Query().Get("status"))
	limit := 30
	if l, err := strconv.Atoi(r.URL.Query().Get("limit")); err == nil && l > 0 && l <= 100 {
		limit = l
	}

	rows, err := s.Pool.Query(r.Context(), `
		SELECT m.id, m.slug, m.title, m.status, m.cover_url,
		       (SELECT TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM c.chapter_number::text))
		        FROM chapters c
		        WHERE c.manga_id = m.id AND c.status = 'published'
		        ORDER BY c.chapter_number DESC LIMIT 1) AS latest_chapter
		FROM manga m
		WHERE ($1 = '' OR m.title ILIKE '%' || $1 || '%')
		  AND ($2 = '' OR m.status = $2)
		ORDER BY m.updated_at DESC
		LIMIT $3
	`, q, status, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load manga catalog")
		return
	}
	defer rows.Close()

	list := []MangaSummary{}
	for rows.Next() {
		var item MangaSummary
		if err := rows.Scan(&item.ID, &item.Slug, &item.Title, &item.Status, &item.CoverURL, &item.LatestChapter); err != nil {
			writeError(w, http.StatusInternalServerError, "scan error")
			return
		}
		list = append(list, item)
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"items": list})
}

func (s *Server) GetMangaDetail(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	var detail MangaDetail
	err := s.Pool.QueryRow(r.Context(), `
		SELECT id, slug, title, synopsis, status, cover_url
		FROM manga WHERE slug = $1
	`, slug).Scan(&detail.ID, &detail.Slug, &detail.Title, &detail.Synopsis, &detail.Status, &detail.CoverURL)
	if err != nil {
		writeError(w, http.StatusNotFound, "manga not found")
		return
	}

	rows, err := s.Pool.Query(r.Context(), `
		SELECT id, TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM chapter_number::text)), title, created_at::text
		FROM chapters
		WHERE manga_id = $1 AND status = 'published'
		ORDER BY chapter_number DESC
	`, detail.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load chapters")
		return
	}
	defer rows.Close()

	detail.Chapters = []ChapterSummary{}
	for rows.Next() {
		var c ChapterSummary
		if err := rows.Scan(&c.ID, &c.ChapterNumber, &c.Title, &c.CreatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "scan chapter error")
			return
		}
		detail.Chapters = append(detail.Chapters, c)
	}
	writeJSON(w, http.StatusOK, detail)
}

func (s *Server) GetChapterPages(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	chParam := chi.URLParam(r, "chapterNumber")

	var resp ChapterReaderResponse
	var chNumNumeric float64
	err := s.Pool.QueryRow(r.Context(), `
		SELECT m.id, m.slug, m.title, c.id,
		       TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM c.chapter_number::text)),
		       c.chapter_number::float8, c.title
		FROM chapters c
		JOIN manga m ON m.id = c.manga_id
		WHERE m.slug = $1 AND c.chapter_number = $2::numeric AND c.status = 'published'
	`, slug, chParam).Scan(
		&resp.MangaID, &resp.MangaSlug, &resp.MangaTitle,
		&resp.ChapterID, &resp.ChapterNumber, &chNumNumeric, &resp.ChapterTitle,
	)
	if err != nil {
		writeError(w, http.StatusNotFound, "chapter not found")
		return
	}

	_ = s.Pool.QueryRow(r.Context(), `
		SELECT TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM chapter_number::text))
		FROM chapters
		WHERE manga_id = $1 AND status = 'published' AND chapter_number < $2
		ORDER BY chapter_number DESC LIMIT 1
	`, resp.MangaID, chNumNumeric).Scan(&resp.PrevChapter)

	_ = s.Pool.QueryRow(r.Context(), `
		SELECT TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM chapter_number::text))
		FROM chapters
		WHERE manga_id = $1 AND status = 'published' AND chapter_number > $2
		ORDER BY chapter_number ASC LIMIT 1
	`, resp.MangaID, chNumNumeric).Scan(&resp.NextChapter)

	rows, err := s.Pool.Query(r.Context(), `
		SELECT page_number, image_url, width, height
		FROM pages
		WHERE chapter_id = $1
		ORDER BY page_number ASC
	`, resp.ChapterID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load pages")
		return
	}
	defer rows.Close()

	resp.Pages = []PageItem{}
	for rows.Next() {
		var p PageItem
		if err := rows.Scan(&p.PageNumber, &p.ImageURL, &p.Width, &p.Height); err != nil {
			writeError(w, http.StatusInternalServerError, "scan page error")
			return
		}
		resp.Pages = append(resp.Pages, p)
	}

	// Allow CDN/browser caching of static published chapter metadata (NFR3).
	w.Header().Set("Cache-Control", "public, max-age=300, stale-while-revalidate=600")
	writeJSON(w, http.StatusOK, resp)
}
