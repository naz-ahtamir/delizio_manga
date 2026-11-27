import Link from "next/link";
import type { MangaSummary } from "@/lib/types";

const statusLabel: Record<string, string> = {
  ongoing: "ONGOING",
  completed: "COMPLETED",
  hiatus: "HIATUS",
};

export default function MangaCard({ manga }: { manga: MangaSummary }) {
  return (
    <Link
      href={`/manga/${manga.slug}`}
      className="group flex flex-col border-[3px] border-black bg-white shadow-[6px_6px_0px_#000] transition-all duration-150 hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[3px_3px_0px_#000]"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden border-b-[3px] border-black bg-[#EAE5D9]">
        {manga.cover_url ? (
          <img
            src={manga.cover_url}
            alt={manga.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full items-center justify-center font-mono text-xs font-bold uppercase text-black/60">
            NO COVER
          </div>
        )}
        <span className="absolute left-2 top-2 border-2 border-black bg-[#B8FF00] px-2 py-0.5 font-mono text-[11px] font-black text-black">
          {statusLabel[manga.status] ?? manga.status}
        </span>
        {manga.latest_chapter && (
          <span className="absolute bottom-2 right-2 border-2 border-black bg-[#FF3B30] px-2 py-0.5 font-mono text-[11px] font-black text-white">
            CH. {manga.latest_chapter}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between bg-white p-3">
        <h3 className="line-clamp-2 text-sm font-black uppercase leading-snug text-black group-hover:underline">
          {manga.title}
        </h3>
        <span className="mt-2 font-mono text-[11px] font-bold text-black/70">
          READ NOW →
        </span>
      </div>
    </Link>
  );
}
