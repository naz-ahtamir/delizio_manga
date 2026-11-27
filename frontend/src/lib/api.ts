import {
  SAMPLE_CHAPTER_READER,
  SAMPLE_MANGA_DETAIL,
  SAMPLE_MANGA_SUMMARY,
} from "./sampleManga";
import type {
  ChapterReaderResponse,
  ImportJobStatus,
  MangaDetail,
  MangaSummary,
  ReadingProgress,
  UserProfile,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("dm_token");
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem("dm_token", token);
  else localStorage.removeItem("dm_token");
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchMangaList(q = "", status = ""): Promise<MangaSummary[]> {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  const qs = params.toString();

  try {
    const data = await request<{ items: MangaSummary[] }>(`/api/manga${qs ? `?${qs}` : ""}`, {
      cache: "no-store",
    });
    if (data.items.length > 0) return data.items;
  } catch {
    // Fallback to built-in sample manga when backend/DB is not running yet.
  }

  const matchesQuery =
    !q || SAMPLE_MANGA_SUMMARY.title.toLowerCase().includes(q.toLowerCase());
  const matchesStatus = !status || SAMPLE_MANGA_SUMMARY.status === status;
  return matchesQuery && matchesStatus ? [SAMPLE_MANGA_SUMMARY] : [];
}

export async function fetchMangaDetail(slug: string): Promise<MangaDetail> {
  try {
    return await request<MangaDetail>(`/api/manga/${encodeURIComponent(slug)}`, {
      cache: "no-store",
    });
  } catch (err) {
    if (slug === SAMPLE_MANGA_DETAIL.slug) return SAMPLE_MANGA_DETAIL;
    throw err;
  }
}

export async function fetchChapterPages(
  slug: string,
  chapterNumber: string
): Promise<ChapterReaderResponse> {
  try {
    return await request<ChapterReaderResponse>(
      `/api/manga/${encodeURIComponent(slug)}/chapters/${encodeURIComponent(chapterNumber)}`
    );
  } catch (err) {
    if (slug === SAMPLE_CHAPTER_READER.manga_slug && chapterNumber === "1") {
      return SAMPLE_CHAPTER_READER;
    }
    throw err;
  }
}

export async function login(email: string, password: string) {
  return request<{ token: string; user: UserProfile }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function register(email: string, password: string) {
  return request<{ token: string; user: UserProfile }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchMe(): Promise<UserProfile> {
  return request<UserProfile>("/api/auth/me");
}

export async function fetchProgress(mangaId: number): Promise<ReadingProgress | null> {
  const res = await request<{ progress: ReadingProgress | null }>(`/api/progress/${mangaId}`);
  return res.progress;
}

export async function saveProgress(mangaId: number, chapterId: number, lastPage: number) {
  return request<{ status: string }>(`/api/progress/${mangaId}`, {
    method: "PUT",
    body: JSON.stringify({ chapter_id: chapterId, last_page: lastPage }),
  });
}

export async function adminListManga(): Promise<MangaSummary[]> {
  const data = await request<{ items: MangaSummary[] }>("/api/admin/manga");
  return data.items;
}

export async function adminCreateManga(payload: {
  title: string;
  slug?: string;
  synopsis: string;
  status: string;
  cover_url: string;
}) {
  return request<{ id: number; slug: string; title: string }>("/api/admin/manga", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function adminImportGDriveChapter(
  mangaId: number,
  payload: {
    chapter_number: number;
    title: string;
    gdrive_url: string;
    auto_publish: boolean;
  }
) {
  return request<{ job_id: string; total_files: number; status: string }>(
    `/api/admin/manga/${mangaId}/chapters/import-gdrive`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function adminGetImportJob(jobId: string): Promise<ImportJobStatus> {
  return request<ImportJobStatus>(`/api/admin/import-jobs/${encodeURIComponent(jobId)}`);
}
