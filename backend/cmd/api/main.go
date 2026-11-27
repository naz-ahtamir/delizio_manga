package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"delizio-manga-backend/internal/auth"
	"delizio-manga-backend/internal/config"
	"delizio-manga-backend/internal/db"
	"delizio-manga-backend/internal/gdrive"
	"delizio-manga-backend/internal/handlers"
	"delizio-manga-backend/internal/storage"
	"delizio-manga-backend/internal/worker"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	ctx := context.Background()
	cfg := config.Load()

	pool, err := db.NewPool(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database connection failed: %v", err)
	}
	defer pool.Close()

	bootstrapAdmin(ctx, pool, cfg)

	r2, err := storage.NewR2Storage(ctx, cfg)
	if err != nil {
		log.Printf("warning: R2/S3 storage disabled: %v", err)
	}

	gd, err := gdrive.NewClient(ctx, cfg.GDriveSAJSON, cfg.GDriveAPIKey)
	if err != nil {
		log.Printf("warning: Google Drive client disabled: %v", err)
	}

	srv := &handlers.Server{
		Pool:     pool,
		Cfg:      cfg,
		R2:       r2,
		GDrive:   gd,
		Importer: worker.NewImporter(pool, gd, r2),
	}

	httpSrv := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      handlers.NewRouter(srv),
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		log.Printf("Delizio Manga API listening on :%s", cfg.Port)
		if err := httpSrv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("listen error: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = httpSrv.Shutdown(shutdownCtx)
}

func bootstrapAdmin(ctx context.Context, pool *pgxpool.Pool, cfg config.Config) {
	if cfg.AdminEmail == "" || cfg.AdminPassword == "" {
		return
	}
	hash, err := auth.HashPassword(cfg.AdminPassword)
	if err != nil {
		return
	}
	_, _ = pool.Exec(ctx, `
		INSERT INTO users (email, password_hash, role)
		VALUES ($1, $2, 'admin')
		ON CONFLICT (email) DO NOTHING
	`, cfg.AdminEmail, hash)
}
