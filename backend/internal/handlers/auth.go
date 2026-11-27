package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"delizio-manga-backend/internal/auth"
	"github.com/go-chi/chi/v5"
)

type authRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (s *Server) Register(w http.ResponseWriter, r *http.Request) {
	var req authRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	email := strings.ToLower(strings.TrimSpace(req.Email))
	if email == "" || len(req.Password) < 6 {
		writeError(w, http.StatusBadRequest, "valid email and password (min 6 chars) required")
		return
	}

	hash, err := auth.HashPassword(req.Password)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "password hashing failed")
		return
	}

	var userID, role string
	err = s.Pool.QueryRow(r.Context(), `
		INSERT INTO users (email, password_hash, role)
		VALUES ($1, $2, 'reader')
		RETURNING id::text, role
	`, email, hash).Scan(&userID, &role)
	if err != nil {
		writeError(w, http.StatusConflict, "email already registered")
		return
	}

	token, err := auth.GenerateToken(s.Cfg.JWTSecret, userID, role)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "token generation failed")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]interface{}{
		"token": token,
		"user":  map[string]string{"id": userID, "email": email, "role": role},
	})
}

func (s *Server) Login(w http.ResponseWriter, r *http.Request) {
	var req authRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	email := strings.ToLower(strings.TrimSpace(req.Email))

	var userID, hash, role string
	err := s.Pool.QueryRow(r.Context(), `
		SELECT id::text, password_hash, role FROM users WHERE email = $1
	`, email).Scan(&userID, &hash, &role)
	if err != nil || !auth.CheckPassword(hash, req.Password) {
		writeError(w, http.StatusUnauthorized, "invalid email or password")
		return
	}

	token, err := auth.GenerateToken(s.Cfg.JWTSecret, userID, role)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "token generation failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"token": token,
		"user":  map[string]string{"id": userID, "email": email, "role": role},
	})
}

func (s *Server) Me(w http.ResponseWriter, r *http.Request) {
	userID, _ := r.Context().Value(auth.UserIDKey).(string)
	var email, role string
	err := s.Pool.QueryRow(r.Context(), `SELECT email, role FROM users WHERE id = $1`, userID).Scan(&email, &role)
	if err != nil {
		writeError(w, http.StatusNotFound, "user not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"id": userID, "email": email, "role": role})
}

func (s *Server) GetProgress(w http.ResponseWriter, r *http.Request) {
	userID, _ := r.Context().Value(auth.UserIDKey).(string)
	mangaID, err := strconv.ParseInt(chi.URLParam(r, "mangaId"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid mangaId")
		return
	}

	var chapterID int64
	var chapterNumber string
	var lastPage int
	err = s.Pool.QueryRow(r.Context(), `
		SELECT rp.chapter_id,
		       TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM c.chapter_number::text)),
		       rp.last_page
		FROM reading_progress rp
		JOIN chapters c ON c.id = rp.chapter_id
		WHERE rp.user_id = $1 AND rp.manga_id = $2
	`, userID, mangaID).Scan(&chapterID, &chapterNumber, &lastPage)
	if err != nil {
		writeJSON(w, http.StatusOK, map[string]interface{}{"progress": nil})
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"progress": map[string]interface{}{
			"chapter_id":     chapterID,
			"chapter_number": chapterNumber,
			"last_page":      lastPage,
		},
	})
}

func (s *Server) SaveProgress(w http.ResponseWriter, r *http.Request) {
	userID, _ := r.Context().Value(auth.UserIDKey).(string)
	mangaID, err := strconv.ParseInt(chi.URLParam(r, "mangaId"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid mangaId")
		return
	}

	var req struct {
		ChapterID int64 `json:"chapter_id"`
		LastPage  int   `json:"last_page"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.ChapterID <= 0 || req.LastPage <= 0 {
		writeError(w, http.StatusBadRequest, "valid chapter_id and last_page required")
		return
	}

	_, err = s.Pool.Exec(r.Context(), `
		INSERT INTO reading_progress (user_id, manga_id, chapter_id, last_page, updated_at)
		VALUES ($1, $2, $3, $4, NOW())
		ON CONFLICT (user_id, manga_id)
		DO UPDATE SET chapter_id = EXCLUDED.chapter_id, last_page = EXCLUDED.last_page, updated_at = NOW()
	`, userID, mangaID, req.ChapterID, req.LastPage)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to save progress")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "saved"})
}
