"use client";

import { useEffect, useState } from "react";
import { FolderUp, PlusCircle } from "lucide-react";
import Navbar from "@/components/Navbar";
import {
  adminCreateManga,
  adminGetImportJob,
  adminImportGDriveChapter,
  adminListManga,
} from "@/lib/api";
import type { ImportJobStatus, MangaSummary } from "@/lib/types";

export default function AdminPage() {
  const [mangaList, setMangaList] = useState<MangaSummary[]>([]);
  const [authError, setAuthError] = useState("");

  const [title, setTitle] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [status, setStatus] = useState("ongoing");
  const [coverUrl, setCoverUrl] = useState("");
  const [mangaMsg, setMangaMsg] = useState("");

  const [selectedMangaId, setSelectedMangaId] = useState<number>(0);
  const [chapterNumber, setChapterNumber] = useState("1");
  const [chapterTitle, setChapterTitle] = useState("");
  const [gdriveUrl, setGdriveUrl] = useState("");
  const [autoPublish, setAutoPublish] = useState(true);
  const [importError, setImportError] = useState("");
  const [job, setJob] = useState<ImportJobStatus | null>(null);

  const loadManga = () => {
    adminListManga()
      .then((items) => {
        setMangaList(items);
        if (items.length > 0 && selectedMangaId === 0) {
          setSelectedMangaId(items[0].id);
          setChapterNumber(String((items[0].max_chapter || 0) + 1));
        }
      })
      .catch((err: Error) => setAuthError(err.message));
  };

  useEffect(() => {
    loadManga();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!job || job.status === "completed" || job.status === "failed") return;
    const timer = setInterval(() => {
      adminGetImportJob(job.job_id)
        .then((next) => {
          setJob(next);
          if (next.status === "completed") loadManga();
        })
        .catch(() => {});
    }, 1500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  async function handleCreateManga(e: React.FormEvent) {
    e.preventDefault();
    setMangaMsg("");
    try {
      const created = await adminCreateManga({
        title,
        synopsis,
        status,
        cover_url: coverUrl,
      });
      setMangaMsg(`Manga "${created.title}" created successfully!`);
      setTitle("");
      setSynopsis("");
      setCoverUrl("");
      loadManga();
      setSelectedMangaId(created.id);
      setChapterNumber("1");
    } catch (err) {
      setMangaMsg(err instanceof Error ? err.message : "Failed to create manga");
    }
  }

  async function handleImportGDrive(e: React.FormEvent) {
    e.preventDefault();
    setImportError("");
    if (!selectedMangaId) {
      setImportError("Please select a manga first");
      return;
    }
    try {
      const res = await adminImportGDriveChapter(selectedMangaId, {
        chapter_number: Number(chapterNumber),
        title: chapterTitle,
        gdrive_url: gdriveUrl,
        auto_publish: autoPublish,
      });
      setJob({
        job_id: res.job_id,
        status: "queued",
        total_files: res.total_files,
        processed_files: 0,
        error_message: "",
        chapter_id: null,
      });
      setGdriveUrl("");
      setChapterTitle("");
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to start import");
    }
  }

  const progressPct =
    job && job.total_files > 0
      ? Math.round((job.processed_files / job.total_files) * 100)
      : 0;

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="brutal-card mb-6 bg-[#FFE600] p-5">
          <h1 className="text-2xl font-black uppercase">Admin Panel // GDrive Importer</h1>
          <p className="mt-1 font-mono text-xs font-bold text-black/80">
            ADD NEW MANGA &amp; IMPORT CHAPTERS DIRECTLY FROM GOOGLE DRIVE FOLDERS TO R2/CDN.
          </p>
        </div>

        {authError ? (
          <div className="border-[3px] border-black bg-[#FF3B30] p-4 font-mono text-xs font-bold text-white shadow-[4px_4px_0px_#000]">
            ACCESS DENIED ({authError}). PLEASE SIGN IN WITH AN ADMIN ACCOUNT.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {/* Form 1: Add Manga */}
            <section className="brutal-card p-5">
              <h2 className="flex items-center gap-2 text-base font-black uppercase">
                <PlusCircle className="h-4 w-4 stroke-[2.5]" />
                Add New Manga
              </h2>
              <form onSubmit={handleCreateManga} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  placeholder="MANGA TITLE"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full border-2 border-black bg-[#FAF7F0] px-3 py-2 font-mono text-xs font-bold focus:bg-[#FFE600] focus:outline-none"
                />
                <input
                  type="url"
                  placeholder="COVER URL (CDN/R2)"
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  className="w-full border-2 border-black bg-[#FAF7F0] px-3 py-2 font-mono text-xs font-bold focus:bg-[#FFE600] focus:outline-none"
                />
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full border-2 border-black bg-[#FAF7F0] px-3 py-2 font-mono text-xs font-bold uppercase focus:bg-[#FFE600] focus:outline-none"
                >
                  <option value="ongoing">ONGOING</option>
                  <option value="completed">COMPLETED</option>
                  <option value="hiatus">HIATUS</option>
                </select>
                <textarea
                  rows={3}
                  placeholder="SHORT SYNOPSIS..."
                  value={synopsis}
                  onChange={(e) => setSynopsis(e.target.value)}
                  className="w-full border-2 border-black bg-[#FAF7F0] px-3 py-2 font-mono text-xs font-bold focus:bg-[#FFE600] focus:outline-none"
                />
                {mangaMsg && (
                  <p className="border-2 border-black bg-[#B8FF00] px-2 py-1 font-mono text-xs font-bold">
                    {mangaMsg}
                  </p>
                )}
                <button
                  type="submit"
                  className="brutal-btn w-full bg-[#00E5FF] py-2.5 text-xs font-black uppercase text-black"
                >
                  SAVE MANGA
                </button>
              </form>
            </section>

            {/* Form 2: Import Chapter from Google Drive */}
            <section className="brutal-card p-5">
              <h2 className="flex items-center gap-2 text-base font-black uppercase">
                <FolderUp className="h-4 w-4 stroke-[2.5]" />
                Import Chapter from Google Drive
              </h2>
              <form onSubmit={handleImportGDrive} className="mt-4 space-y-3">
                <select
                  value={selectedMangaId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setSelectedMangaId(id);
                    const found = mangaList.find((m) => m.id === id);
                    if (found) setChapterNumber(String((found.max_chapter || 0) + 1));
                  }}
                  className="w-full border-2 border-black bg-[#FAF7F0] px-3 py-2 font-mono text-xs font-bold focus:bg-[#FFE600] focus:outline-none"
                >
                  <option value={0}>-- SELECT MANGA --</option>
                  {mangaList.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    required
                    placeholder="CHAPTER NO."
                    value={chapterNumber}
                    onChange={(e) => setChapterNumber(e.target.value)}
                    className="w-full border-2 border-black bg-[#FAF7F0] px-3 py-2 font-mono text-xs font-bold focus:bg-[#FFE600] focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="CHAPTER TITLE"
                    value={chapterTitle}
                    onChange={(e) => setChapterTitle(e.target.value)}
                    className="w-full border-2 border-black bg-[#FAF7F0] px-3 py-2 font-mono text-xs font-bold focus:bg-[#FFE600] focus:outline-none"
                  />
                </div>

                <input
                  type="text"
                  required
                  placeholder="https://drive.google.com/drive/folders/..."
                  value={gdriveUrl}
                  onChange={(e) => setGdriveUrl(e.target.value)}
                  className="w-full border-2 border-black bg-[#FAF7F0] px-3 py-2 font-mono text-xs font-bold focus:bg-[#FFE600] focus:outline-none"
                />

                <label className="flex items-center gap-2 font-mono text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={autoPublish}
                    onChange={(e) => setAutoPublish(e.target.checked)}
                    className="h-4 w-4 accent-black"
                  />
                  AUTO-PUBLISH AFTER UPLOAD TO R2/CDN
                </label>

                {importError && (
                  <p className="border-2 border-black bg-[#FF3B30] px-3 py-2 font-mono text-xs font-bold text-white">
                    {importError}
                  </p>
                )}

                <button
                  type="submit"
                  className="brutal-btn w-full bg-[#B8FF00] py-2.5 text-xs font-black uppercase text-black"
                >
                  IMPORT &amp; UPLOAD TO R2
                </button>
              </form>

              {job && (
                <div className="mt-4 border-2 border-black bg-[#FAF7F0] p-3 font-mono text-xs font-bold">
                  <div className="flex justify-between">
                    <span>STATUS: {job.status.toUpperCase()}</span>
                    <span>
                      {job.processed_files}/{job.total_files} ({progressPct}%)
                    </span>
                  </div>
                  <div className="mt-2 h-3 w-full border-2 border-black bg-white">
                    <div
                      className="h-full bg-[#B8FF00] transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  {job.error_message && (
                    <p className="mt-2 text-[#FF3B30]">{job.error_message}</p>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </>
  );
}
