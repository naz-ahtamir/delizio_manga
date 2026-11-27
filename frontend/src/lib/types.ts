export interface MangaSummary {
  id: number;
  slug: string;
  title: string;
  status: "ongoing" | "completed" | "hiatus";
  cover_url: string;
  latest_chapter?: string | null;
  max_chapter?: number;
}

export interface ChapterSummary {
  id: number;
  chapter_number: string;
  title: string;
  created_at: string;
}

export interface MangaDetail {
  id: number;
  slug: string;
  title: string;
  synopsis: string;
  status: "ongoing" | "completed" | "hiatus";
  cover_url: string;
  chapters: ChapterSummary[];
}

export interface PageItem {
  page_number: number;
  image_url: string;
  width: number;
  height: number;
}

export interface ChapterReaderResponse {
  manga_id: number;
  manga_slug: string;
  manga_title: string;
  chapter_id: number;
  chapter_number: string;
  chapter_title: string;
  prev_chapter: string | null;
  next_chapter: string | null;
  pages: PageItem[];
}

export interface ImportJobStatus {
  job_id: string;
  status: "queued" | "processing" | "completed" | "failed";
  total_files: number;
  processed_files: number;
  error_message: string;
  chapter_id: number | null;
}

export interface UserProfile {
  id: string;
  email: string;
  role: "reader" | "admin";
}

export interface ReadingProgress {
  chapter_id: number;
  chapter_number: string;
  last_page: number;
}
