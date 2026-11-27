# Delizio Manga — Web Baca Manga (Next.js + Go + PostgreSQL + R2/CDN)

Platform baca manga berbasis web yang mengutamakan kecepatan akses (`FCP < 1s`), stabilitas rendering tanpa layout shift, dan kemudahan admin lewat **Google Drive Folder Importer -> R2/S3 + CDN**.

## Arsitektur
- **Frontend (`frontend/`)**: Next.js (App Router, TypeScript, Tailwind CSS)
  - **FR1**: Katalog manga dengan cover, judul, status, dan pencarian.
  - **FR2**: Halaman detail manga (sinopsis, daftar chapter, tombol "Baca").
  - **FR3**: Reader dengan mode **Vertikal (Scroll)** & **Ketuk Kiri/Kanan (Tap L/R, LTR/RTL)**, opsi **Mode Fullscreen** (termasuk fallback immersive untuk iOS Safari), auto-hide HUD, serta **prefetch halaman N+1 & N+2**.
  - **FR4**: Progress tracking posisi baca terakhir pengguna (jika login).
  - **FR5**: Admin Panel sederhana untuk tambah manga & import chapter dari **link folder Google Drive**.
- **Backend (`backend/`)**: Go (`net/http` + `chi` + `pgx/v5`)
  - API publik cepat (`< 200ms`) untuk katalog, detail, dan halaman chapter.
  - Background worker untuk mengambil gambar dari Google Drive API, mengurutkan secara natural, dan mengunggah ke S3/R2 dengan header cache CDN (`Cache-Control: public, max-age=31536000, immutable`).
- **Database (`db/migrations/`)**: PostgreSQL 16.

## Menjalankan di Local Development

1. **Siapkan Environment**
   Salin `.env.example` menjadi `.env` (atau set environment variable) dan isi kredensial PostgreSQL, R2/S3, serta Google Drive (`GDRIVE_SERVICE_ACCOUNT_JSON` atau `GDRIVE_API_KEY`).

2. **Database PostgreSQL**
   Buat database `manga_db` lalu jalankan migration:
   ```bash
   psql -U manga -d manga_db -f db/migrations/001_init.sql
   ```

3. **Backend Go** *(butuh Go 1.23+)*
   ```bash
   cd backend
   go mod tidy
   go run ./cmd/api
   ```

4. **Frontend Next.js** *(Node.js 20+)*
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Buka `http://localhost:3000`.
