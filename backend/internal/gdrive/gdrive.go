package gdrive

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"unicode"

	"google.golang.org/api/drive/v3"
	"google.golang.org/api/option"
)

type ImageFile struct {
	ID       string
	Name     string
	MimeType string
}

type Client struct {
	svc *drive.Service
}

var folderURLRegex = regexp.MustCompile(`(?:/folders/|id=)([a-zA-Z0-9_-]{10,})`)

// ExtractFolderID parses a Google Drive folder URL or raw folder ID.
func ExtractFolderID(input string) (string, error) {
	trimmed := strings.TrimSpace(input)
	if trimmed == "" {
		return "", errors.New("gdrive_url is required")
	}
	if m := folderURLRegex.FindStringSubmatch(trimmed); len(m) == 2 {
		return m[1], nil
	}
	if !strings.Contains(trimmed, "/") && len(trimmed) >= 10 {
		return trimmed, nil
	}
	return "", errors.New("invalid Google Drive folder URL")
}

func NewClient(ctx context.Context, serviceAccountJSON, apiKey string) (*Client, error) {
	var opts []option.ClientOption
	if serviceAccountJSON != "" {
		raw := []byte(serviceAccountJSON)
		if !strings.HasPrefix(strings.TrimSpace(serviceAccountJSON), "{") {
			decoded, err := base64.StdEncoding.DecodeString(serviceAccountJSON)
			if err == nil {
				raw = decoded
			}
		}
		opts = append(opts, option.WithCredentialsJSON(raw), option.WithScopes(drive.DriveReadonlyScope))
	} else if apiKey != "" {
		opts = append(opts, option.WithAPIKey(apiKey))
	} else {
		return nil, errors.New("GDRIVE_SERVICE_ACCOUNT_JSON or GDRIVE_API_KEY must be set")
	}

	svc, err := drive.NewService(ctx, opts...)
	if err != nil {
		return nil, err
	}
	return &Client{svc: svc}, nil
}

// ListImages returns all image files in the given folder, sorted naturally by filename.
func (c *Client) ListImages(ctx context.Context, folderID string) ([]ImageFile, error) {
	query := fmt.Sprintf("'%s' in parents and trashed = false and (mimeType = 'image/jpeg' or mimeType = 'image/png' or mimeType = 'image/webp')", folderID)

	var files []ImageFile
	pageToken := ""
	for {
		call := c.svc.Files.List().
			Q(query).
			Fields("nextPageToken, files(id, name, mimeType)").
			PageSize(200).
			SupportsAllDrives(true).
			IncludeItemsFromAllDrives(true).
			Context(ctx)
		if pageToken != "" {
			call = call.PageToken(pageToken)
		}
		res, err := call.Do()
		if err != nil {
			return nil, fmt.Errorf("failed to list Google Drive folder: %w", err)
		}
		for _, f := range res.Files {
			files = append(files, ImageFile{
				ID:       f.Id,
				Name:     f.Name,
				MimeType: f.MimeType,
			})
		}
		if res.NextPageToken == "" {
			break
		}
		pageToken = res.NextPageToken
	}

	if len(files) == 0 {
		return nil, errors.New("no image files found in Google Drive folder")
	}

	sort.Slice(files, func(i, j int) bool {
		return naturalLess(files[i].Name, files[j].Name)
	})
	return files, nil
}

// DownloadFile downloads the raw bytes of a Google Drive file.
func (c *Client) DownloadFile(ctx context.Context, fileID string) ([]byte, error) {
	resp, err := c.svc.Files.Get(fileID).SupportsAllDrives(true).Context(ctx).Download()
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	return io.ReadAll(resp.Body)
}

// naturalLess orders filenames numerically so "2.jpg" comes before "10.jpg".
func naturalLess(a, b string) bool {
	ia, ib := 0, 0
	for ia < len(a) && ib < len(b) {
		ca, cb := rune(a[ia]), rune(b[ib])
		if unicode.IsDigit(ca) && unicode.IsDigit(cb) {
			ja, jb := ia, ib
			for ja < len(a) && unicode.IsDigit(rune(a[ja])) {
				ja++
			}
			for jb < len(b) && unicode.IsDigit(rune(b[jb])) {
				jb++
			}
			na, _ := strconv.Atoi(a[ia:ja])
			nb, _ := strconv.Atoi(b[ib:jb])
			if na != nb {
				return na < nb
			}
			ia, ib = ja, jb
			continue
		}
		la, lb := unicode.ToLower(ca), unicode.ToLower(cb)
		if la != lb {
			return la < lb
		}
		ia++
		ib++
	}
	return len(a) < len(b)
}
