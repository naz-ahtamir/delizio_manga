"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import MangaReader from "@/components/MangaReader";
import { fetchChapterPages } from "@/lib/api";
import type { ChapterReaderResponse } from "@/lib/types";

export default function ReadChapterPage() {
  const params = useParams<{ slug: string; chapter: string }>();
  const searchParams = useSearchParams();
  const initialPage = Number(searchParams.get("page") || "1") || 1;

  const [data, setData] = useState<ChapterReaderResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params.slug || !params.chapter) return;
    fetchChapterPages(params.slug, params.chapter)
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, [params.slug, params.chapter]);

  if (error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-black p-4 text-sm text-red-300">
        Failed to load chapter: {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-black text-sm text-zinc-400">
        Loading pages...
      </div>
    );
  }

  return <MangaReader data={data} initialPage={initialPage} />;
}
