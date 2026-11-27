package config

import (
	"os"
	"strings"
)

// Config holds runtime configuration loaded from environment variables.
type Config struct {
	Port               string
	DatabaseURL        string
	JWTSecret          string
	CORSOrigin         string
	AdminEmail         string
	AdminPassword      string
	S3Endpoint         string
	S3Region           string
	S3Bucket           string
	S3AccessKeyID      string
	S3SecretAccessKey  string
	CDNPublicURL       string
	GDriveSAJSON       string
	GDriveAPIKey       string
}

// Load reads configuration from environment with safe local defaults.
func Load() Config {
	return Config{
		Port:              getEnv("PORT", "8080"),
		DatabaseURL:       getEnv("DATABASE_URL", "postgres://manga:mangapass@localhost:5432/manga_db?sslmode=disable"),
		JWTSecret:         getEnv("JWT_SECRET", "dev-secret-change-in-production"),
		CORSOrigin:        getEnv("CORS_ORIGIN", "http://localhost:3000"),
		AdminEmail:        getEnv("ADMIN_BOOTSTRAP_EMAIL", ""),
		AdminPassword:     getEnv("ADMIN_BOOTSTRAP_PASSWORD", ""),
		S3Endpoint:        getEnv("S3_ENDPOINT", ""),
		S3Region:          getEnv("S3_REGION", "auto"),
		S3Bucket:          getEnv("S3_BUCKET", "manga-assets"),
		S3AccessKeyID:     getEnv("S3_ACCESS_KEY_ID", ""),
		S3SecretAccessKey: getEnv("S3_SECRET_ACCESS_KEY", ""),
		CDNPublicURL:      strings.TrimRight(getEnv("CDN_PUBLIC_URL", ""), "/"),
		GDriveSAJSON:      getEnv("GDRIVE_SERVICE_ACCOUNT_JSON", ""),
		GDriveAPIKey:      getEnv("GDRIVE_API_KEY", ""),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
