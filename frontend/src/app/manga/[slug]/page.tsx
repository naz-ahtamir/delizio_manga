"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen } from "lucide-react";
import Navbar from "@/components/Navbar";
import { fetchMangaDetail, fetchProgress } from "@/lib/api";
import type { MangaDetail, ReadingProgress } from "@/lib/types";

export default function MangaDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [manga, setManga] = useState<MangaDetail | null>(null);
  const [progress, setProgress] = useState<ReadingProgress | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!slug) return;
    fetchMangaDetail(slug)
      .then((detail) => {
        setManga(detail);
        const token = localStorage.getItem("dm_token");
        if (token) {
          fetchProgress(detail.id)
            .then(setProgress)
            .catch(() => {});
        }
      })
      .catch((err: Error) => setError(err.message));
  }, [slug]);

  const firstChapter =
    manga && manga.chapters.length > 0
      ? manga.chapters[manga.chapters.length - 1].chapter_number
      : null;

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Link
          href="/"
          className="brutal-btn mb-6 inline-flex items-center gap-2 bg-white px-3 py-1.5 font-mono text-xs font-bold uppercase"
        >
          <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
          BACK TO CATALOG
        </Link>

        {error ? (
          <div className="border-[3px] border-black bg-[#FF3B30] p-4 font-mono text-xs font-bold text-white shadow-[4px_4px_0px_#000]">
            {error}
          </div>
        ) : !manga ? (
          <div className="h-64 animate-pulse border-[3px] border-black bg-[#EAE5D9] shadow-[6px_6px_0px_#000]" />
        ) : (
          <>
            <div className="brutal-card flex flex-col gap-6 p-6 sm:flex-row">
              <div className="w-48 shrink-0 overflow-hidden border-[3px] border-black bg-[#EAE5D9] shadow-[4px_4px_0px_#000]">
                {manga.cover_url ? (
                  <img
                    src={manga.cover_url}
                    alt={manga.title}
                    className="aspect-[2/3] h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[2/3] items-center justify-center font-mono text-xs font-bold">
                    NO COVER
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between gap-4">
                <div>
                  <span className="inline-block border-2 border-black bg-[#B8FF00] px-2.5 py-0.5 font-mono text-xs font-black uppercase">
                    {manga.status}
                  </span>
                  <h1 className="mt-3 text-3xl font-black uppercase leading-tight">
                    {manga.title}
                  </h1>
                  <p className="mt-3 whitespace-pre-line font-mono text-xs leading-relaxed text-black/80">
                    {manga.synopsis || "No synopsis available."}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  {progress && (
                    <Link
                      href={`/read/${manga.slug}/${progress.chapter_number}?page=${progress.last_page}`}
                      className="brutal-btn inline-flex items-center gap-2 bg-[#FFE600] px-4 py-2.5 text-xs font-black uppercase text-black"
                    >
                      <BookOpen className="h-4 w-4 stroke-[2.5]" />
                      RESUME CH. {progress.chapter_number} (P. {progress.last_page})
                    </Link>
                  )}

                  {firstChapter && (
                    <Link
                      href={`/read/${manga.slug}/${firstChapter}`}
                      className="brutal-btn inline-flex items-center gap-2 bg-[#B8FF00] px-4 py-2.5 text-xs font-black uppercase text-black"
                    >
                      <BookOpen className="h-4 w-4 stroke-[2.5]" />
                      READ CHAPTER {firstChapter}
                    </Link>
                  )}
                </div>
              </div>
            </div>

            <section className="mt-8">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="border-2 border-black bg-black px-3 py-1 font-mono text-sm font-black uppercase text-[#FFE600]">
                  CHAPTER LIST ({manga.chapters.length})
                </h2>
              </div>

              {manga.chapters.length === 0 ? (
                <p className="brutal-card p-6 font-mono text-xs font-bold uppercase">
                  NO CHAPTERS PUBLISHED YET.
                </p>
              ) : (
                <div className="space-y-3">
                  {manga.chapters.map((ch) => (
                    <Link
                      key={ch.id}
                      href={`/read/${manga.slug}/${ch.chapter_number}`}
                      className="brutal-btn flex items-center justify-between bg-white px-4 py-3 text-sm font-bold text-black hover:bg-[#FFE600]"
                    >
                      <span className="uppercase">
                        CHAPTER {ch.chapter_number}
                        {ch.title ? ` // ${ch.title}` : ""}
                      </span>
                      <span className="border-2 border-black bg-black px-2 py-0.5 font-mono text-xs font-black text-white">
                        READ →
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
