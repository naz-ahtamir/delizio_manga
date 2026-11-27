"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import MangaCard from "@/components/MangaCard";
import Navbar from "@/components/Navbar";
import { fetchMangaList } from "@/lib/api";
import type { MangaSummary } from "@/lib/types";

export default function HomePage() {
  const [items, setItems] = useState<MangaSummary[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      fetchMangaList(query, status)
        .then((res) => {
          if (active) {
            setItems(res);
            setError("");
          }
        })
        .catch((err: Error) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, status]);

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="brutal-card mb-8 flex flex-col gap-4 bg-[#00E5FF] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-block border-2 border-black bg-black px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#FFE600]">
              FCP &lt; 1S · ANTI-LAG READER
            </span>
            <h1 className="mt-2 text-3xl font-black uppercase tracking-tight text-black">
              Manga Catalog
            </h1>
            <p className="font-mono text-xs font-bold text-black/80">
              PICK YOUR FAVORITE TITLE · TAP LEFT/RIGHT OR VERTICAL SCROLL
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 stroke-[2.5] text-black" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="SEARCH TITLE..."
                className="w-56 border-2 border-black bg-white py-2 pl-9 pr-3 font-mono text-xs font-bold text-black shadow-[3px_3px_0px_#000] placeholder:text-black/50 focus:bg-[#FFE600] focus:outline-none"
              />
            </div>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="border-2 border-black bg-white px-3 py-2 font-mono text-xs font-bold uppercase text-black shadow-[3px_3px_0px_#000] focus:bg-[#FFE600] focus:outline-none"
            >
              <option value="">ALL STATUS</option>
              <option value="ongoing">ONGOING</option>
              <option value="completed">COMPLETED</option>
              <option value="hiatus">HIATUS</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-6 border-[3px] border-black bg-[#FF3B30] p-4 font-mono text-xs font-bold text-white shadow-[4px_4px_0px_#000]">
            ERROR: {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[2/3] animate-pulse border-[3px] border-black bg-[#EAE5D9] shadow-[6px_6px_0px_#000]"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="brutal-card p-10 text-center font-mono text-sm font-bold uppercase">
            NO MANGA FOUND.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-5">
            {items.map((m) => (
              <MangaCard key={m.id} manga={m} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
