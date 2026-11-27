import type { ChapterReaderResponse, MangaDetail, MangaSummary } from "./types";

export const SAMPLE_MANGA_SUMMARY: MangaSummary = {
  id: 999,
  slug: "kopi-dan-pedang",
  title: "Coffee & Katana: Midnight Shift",
  status: "ongoing",
  cover_url: "/sample-manga/cover.svg",
  latest_chapter: "1",
};

export const SAMPLE_MANGA_DETAIL: MangaDetail = {
  id: 999,
  slug: "kopi-dan-pedang",
  title: "Coffee & Katana: Midnight Shift",
  synopsis:
    "In a 24-hour coffee shop on the corner of Neo-Jakarta, an ex-monster hunter barista must serve otherworldly customers while pulling the perfect espresso shot.",
  status: "ongoing",
  cover_url: "/sample-manga/cover.svg",
  chapters: [
    {
      id: 9991,
      chapter_number: "1",
      title: "The 2 AM Customer",
      created_at: "2026-11-27T00:00:00Z",
    },
  ],
};

export const SAMPLE_CHAPTER_READER: ChapterReaderResponse = {
  manga_id: 999,
  manga_slug: "kopi-dan-pedang",
  manga_title: "Coffee & Katana: Midnight Shift",
  chapter_id: 9991,
  chapter_number: "1",
  chapter_title: "The 2 AM Customer",
  prev_chapter: null,
  next_chapter: null,
  pages: [
    { page_number: 1, image_url: "/sample-manga/ch1-01.svg", width: 800, height: 1200 },
    { page_number: 2, image_url: "/sample-manga/ch1-02.svg", width: 800, height: 1200 },
    { page_number: 3, image_url: "/sample-manga/ch1-03.svg", width: 800, height: 1200 },
    { page_number: 4, image_url: "/sample-manga/ch1-04.svg", width: 800, height: 1200 },
  ],
};
