package handlers

import (
	"encoding/json"
	"net/http"

	"delizio-manga-backend/internal/auth"
	"delizio-manga-backend/internal/config"
	"delizio-manga-backend/internal/gdrive"
	"delizio-manga-backend/internal/storage"
	"delizio-manga-backend/internal/worker"
	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Server struct {
	Pool     *pgxpool.Pool
	Cfg      config.Config
	R2       *storage.R2Storage
	GDrive   *gdrive.Client
	Importer *worker.Importer
}

func NewRouter(s *Server) http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{s.Cfg.CORSOrigin, "http://localhost:3000"},
		AllowedMethods:   []string{"GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	r.Route("/api", func(r chi.Router) {
		// Public catalog & reader endpoints (NFR2: < 200ms)
		r.Get("/manga", s.ListManga)
		r.Get("/manga/{slug}", s.GetMangaDetail)
		r.Get("/manga/{slug}/chapters/{chapterNumber}", s.GetChapterPages)

		// Auth
		r.Post("/auth/register", s.Register)
		r.Post("/auth/login", s.Login)

		// Authenticated reader routes (FR4)
		r.Group(func(r chi.Router) {
			r.Use(auth.RequireAuth(s.Cfg.JWTSecret))
			r.Get("/auth/me", s.Me)
			r.Get("/progress/{mangaId}", s.GetProgress)
			r.Put("/progress/{mangaId}", s.SaveProgress)
		})

		// Admin Panel routes (FR5)
		r.Route("/admin", func(r chi.Router) {
			r.Use(auth.RequireAuth(s.Cfg.JWTSecret))
			r.Use(auth.RequireAdmin)

			r.Get("/manga", s.AdminListManga)
			r.Post("/manga", s.AdminCreateManga)
			r.Patch("/manga/{id}", s.AdminUpdateManga)
			r.Post("/manga/{id}/chapters/import-gdrive", s.AdminImportGDriveChapter)
			r.Get("/import-jobs/{jobId}", s.AdminGetImportJob)
			r.Patch("/chapters/{id}", s.AdminUpdateChapter)
		})
	})

	return r
}

func writeJSON(w http.ResponseWriter, status int, payload interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
