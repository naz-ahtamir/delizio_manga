package storage

import (
	"bytes"
	"context"
	"errors"
	"fmt"

	"delizio-manga-backend/internal/config"
	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

// R2Storage uploads immutable chapter assets to Cloudflare R2 / AWS S3.
type R2Storage struct {
	client       *s3.Client
	bucket       string
	cdnPublicURL string
}

func NewR2Storage(ctx context.Context, cfg config.Config) (*R2Storage, error) {
	if cfg.S3Endpoint == "" || cfg.S3AccessKeyID == "" || cfg.S3SecretAccessKey == "" {
		return nil, errors.New("S3/R2 credentials are not configured")
	}

	awsCfg, err := awsconfig.LoadDefaultConfig(
		ctx,
		awsconfig.WithRegion(cfg.S3Region),
		awsconfig.WithCredentialsProvider(credentials.NewStaticCredentialsProvider(
			cfg.S3AccessKeyID,
			cfg.S3SecretAccessKey,
			"",
		)),
	)
	if err != nil {
		return nil, err
	}

	client := s3.NewFromConfig(awsCfg, func(o *s3.Options) {
		o.BaseEndpoint = aws.String(cfg.S3Endpoint)
		o.UsePathStyle = true
	})

	return &R2Storage{
		client:       client,
		bucket:       cfg.S3Bucket,
		cdnPublicURL: cfg.CDNPublicURL,
	}, nil
}

// UploadObject uploads bytes with long-lived immutable CDN cache headers (NFR3).
func (s *R2Storage) UploadObject(ctx context.Context, key, contentType string, data []byte) (string, error) {
	cacheControl := "public, max-age=31536000, immutable"
	_, err := s.client.PutObject(ctx, &s3.PutObjectInput{
		Bucket:       aws.String(s.bucket),
		Key:          aws.String(key),
		Body:         bytes.NewReader(data),
		ContentType:  aws.String(contentType),
		CacheControl: aws.String(cacheControl),
	})
	if err != nil {
		return "", err
	}
	if s.cdnPublicURL != "" {
		return fmt.Sprintf("%s/%s", s.cdnPublicURL, key), nil
	}
	return key, nil
}
