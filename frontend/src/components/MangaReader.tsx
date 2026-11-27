"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Maximize2,
  Minimize2,
  Rows3,
} from "lucide-react";
import { saveProgress } from "@/lib/api";
import type { ChapterReaderResponse } from "@/lib/types";

type ReadingMode = "tap" | "vertical";
type TapDirection = "ltr" | "rtl";

interface MangaReaderProps {
  data: ChapterReaderResponse;
  initialPage?: number;
}

export default function MangaReader({ data, initialPage = 1 }: MangaReaderProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);

  const totalPages = data.pages.length;
  const [currentPage, setCurrentPage] = useState(() =>
    Math.min(Math.max(initialPage, 1), Math.max(totalPages, 1))
  );
  const [mode, setMode] = useState<ReadingMode>("tap");
  const [tapDirection, setTapDirection] = useState<TapDirection>("ltr");
  const [hudVisible, setHudVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const savedMode = localStorage.getItem("dm_reading_mode") as ReadingMode | null;
    const savedDir = localStorage.getItem("dm_tap_dir") as TapDirection | null;
    if (savedMode === "tap" || savedMode === "vertical") setMode(savedMode);
    if (savedDir === "ltr" || savedDir === "rtl") setTapDirection(savedDir);
  }, []);

  const updateMode = (next: ReadingMode) => {
    setMode(next);
    localStorage.setItem("dm_reading_mode", next);
  };

  const updateDirection = (next: TapDirection) => {
    setTapDirection(next);
    localStorage.setItem("dm_tap_dir", next);
  };

  // Prefetch N+1 and N+2 images for instant tap transitions (FR3).
  useEffect(() => {
    if (mode !== "tap" || totalPages === 0) return;
    [currentPage, currentPage + 1].forEach((idx) => {
      if (idx >= 0 && idx < totalPages) {
        const img = new Image();
        img.src = data.pages[idx].image_url;
      }
    });
  }, [currentPage, mode, totalPages, data.pages]);

  // Debounced reading progress persistence (FR4).
  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("dm_token") : null;
    if (!token) return;
    const timer = setTimeout(() => {
      saveProgress(data.manga_id, data.chapter_id, currentPage).catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [currentPage, data.manga_id, data.chapter_id]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        if (containerRef.current?.requestFullscreen) {
          await containerRef.current.requestFullscreen();
          setHudVisible(false);
        } else {
          setIsFullscreen((prev) => !prev);
          setHudVisible(false);
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
      setHudVisible(false);
    }
  }, []);

  const goNext = useCallback(() => {
    if (currentPage < totalPages) {
      setCurrentPage((p) => p + 1);
    } else if (data.next_chapter) {
      router.push(`/read/${data.manga_slug}/${data.next_chapter}`);
    }
  }, [currentPage, totalPages, data.next_chapter, data.manga_slug, router]);

  const goPrev = useCallback(() => {
    if (currentPage > 1) {
      setCurrentPage((p) => p - 1);
    } else if (data.prev_chapter) {
      router.push(`/read/${data.manga_slug}/${data.prev_chapter}`);
    }
  }, [currentPage, data.prev_chapter, data.manga_slug, router]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (mode !== "tap") return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        tapDirection === "ltr" ? goNext() : goPrev();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        tapDirection === "ltr" ? goPrev() : goNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, tapDirection, goNext, goPrev, toggleFullscreen]);

  const handleTapZoneClick = (zone: "left" | "center" | "right") => {
    if (zone === "center") {
      setHudVisible((v) => !v);
      return;
    }
    if (zone === "left") {
      tapDirection === "ltr" ? goPrev() : goNext();
    } else {
      tapDirection === "ltr" ? goNext() : goPrev();
    }
  };

  const activePage = data.pages[currentPage - 1];

  return (
    <div
      ref={containerRef}
      className={`relative select-none bg-[#121212] text-black ${
        isFullscreen ? "fixed inset-0 z-50 h-dvh w-screen overflow-y-auto" : "min-h-dvh"
      }`}
    >
      {/* Top Neo-Brutalist Reader HUD */}
      <header
        className={`fixed inset-x-0 top-0 z-30 flex items-center justify-between border-b-[3px] border-black bg-[#FFE600] px-4 py-2.5 transition-opacity duration-200 ${
          hudVisible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <Link
            href={`/manga/${data.manga_slug}`}
            className="brutal-btn bg-white p-1.5 text-black"
            title="Back to manga details"
          >
            <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
          </Link>
          <div className="truncate">
            <p className="truncate text-sm font-black uppercase text-black">
              {data.manga_title}
            </p>
            <p className="font-mono text-[11px] font-bold text-black/80">
              CH. {data.chapter_number}
              {data.chapter_title ? ` // ${data.chapter_title}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs font-black">
          <button
            onClick={() => updateMode(mode === "tap" ? "vertical" : "tap")}
            className="brutal-btn flex items-center gap-1.5 bg-[#B8FF00] px-2.5 py-1.5 text-black"
            title="Switch reading mode"
          >
            {mode === "tap" ? (
              <Columns2 className="h-4 w-4 stroke-[2.5]" />
            ) : (
              <Rows3 className="h-4 w-4 stroke-[2.5]" />
            )}
            <span>{mode === "tap" ? "TAP" : "VERTICAL"}</span>
          </button>

          {mode === "tap" && (
            <button
              onClick={() => updateDirection(tapDirection === "ltr" ? "rtl" : "ltr")}
              className="brutal-btn bg-white px-2.5 py-1.5 text-black"
              title="Tap direction (LTR / RTL)"
            >
              {tapDirection.toUpperCase()}
            </button>
          )}

          <button
            onClick={toggleFullscreen}
            className="brutal-btn bg-white p-1.5 text-black"
            title="Fullscreen mode (F)"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 stroke-[2.5]" />
            ) : (
              <Maximize2 className="h-4 w-4 stroke-[2.5]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      {totalPages === 0 ? (
        <div className="flex h-dvh items-center justify-center font-mono text-sm font-bold text-white">
          NO PAGES IN THIS CHAPTER YET.
        </div>
      ) : mode === "tap" ? (
        <div
          className="relative flex h-dvh w-full items-center justify-center overflow-hidden bg-[#121212]"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const deltaX = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(deltaX) > 45) {
              if (deltaX < 0) tapDirection === "ltr" ? goNext() : goPrev();
              else tapDirection === "ltr" ? goPrev() : goNext();
            }
          }}
        >
          {activePage && (
            <img
              key={activePage.page_number}
              src={activePage.image_url}
              alt={`Halaman ${activePage.page_number}`}
              width={activePage.width || undefined}
              height={activePage.height || undefined}
              className="max-h-dvh max-w-full border-x-[3px] border-black bg-white object-contain"
            />
          )}

          {/* 3-Zone Tap Overlay: Left 30% | Center 40% | Right 30% */}
          <div className="absolute inset-0 z-10 flex">
            <button
              type="button"
              aria-label="Left tap zone"
              onClick={() => handleTapZoneClick("left")}
              className="h-full w-[30%] cursor-w-resize focus:outline-none"
            />
            <button
              type="button"
              aria-label="Toggle reader menu"
              onClick={() => handleTapZoneClick("center")}
              className="h-full w-[40%] cursor-pointer focus:outline-none"
            />
            <button
              type="button"
              aria-label="Right tap zone"
              onClick={() => handleTapZoneClick("right")}
              className="h-full w-[30%] cursor-e-resize focus:outline-none"
            />
          </div>
        </div>
      ) : (
        <div
          className="mx-auto flex max-w-3xl flex-col items-center pb-24 pt-16"
          onClick={() => setHudVisible((v) => !v)}
        >
          {data.pages.map((page) => (
            <img
              key={page.page_number}
              src={page.image_url}
              alt={`Page ${page.page_number}`}
              width={page.width || undefined}
              height={page.height || undefined}
              loading="lazy"
              className="h-auto w-full border-x-[3px] border-b-[3px] border-black bg-white"
            />
          ))}

          <div className="mt-8 flex items-center gap-3 px-4 font-mono text-xs font-black uppercase">
            {data.prev_chapter && (
              <Link
                href={`/read/${data.manga_slug}/${data.prev_chapter}`}
                className="brutal-btn bg-white px-4 py-2 text-black"
              >
                ← PREV CHAPTER
              </Link>
            )}
            {data.next_chapter && (
              <Link
                href={`/read/${data.manga_slug}/${data.next_chapter}`}
                className="brutal-btn bg-[#B8FF00] px-4 py-2 text-black"
              >
                NEXT CHAPTER →
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Bottom Neo-Brutalist Reader HUD */}
      <footer
        className={`fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-black bg-white px-4 py-2.5 transition-opacity duration-200 ${
          hudVisible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <button
            onClick={goPrev}
            disabled={currentPage <= 1 && !data.prev_chapter}
            className="brutal-btn bg-[#FFE600] p-2 text-black disabled:opacity-40"
            title="Previous"
          >
            <ChevronLeft className="h-4 w-4 stroke-[2.5]" />
          </button>

          {mode === "tap" && totalPages > 0 ? (
            <div className="flex flex-1 items-center gap-3">
              <input
                type="range"
                min={1}
                max={totalPages}
                value={currentPage}
                onChange={(e) => setCurrentPage(Number(e.target.value))}
                className="w-full accent-black"
              />
              <span className="min-w-16 border-2 border-black bg-black px-2 py-0.5 text-center font-mono text-xs font-black text-[#FFE600]">
                {currentPage}/{totalPages}
              </span>
            </div>
          ) : (
            <span className="font-mono text-xs font-black uppercase text-black">
              {totalPages} PAGES · VERTICAL MODE
            </span>
          )}

          <button
            onClick={goNext}
            disabled={currentPage >= totalPages && !data.next_chapter}
            className="brutal-btn bg-[#FFE600] p-2 text-black disabled:opacity-40"
            title="Next"
          >
            <ChevronRight className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>
      </footer>
    </div>
  );
}
