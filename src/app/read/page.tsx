"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Fuse from "fuse.js";
import { BookOpen, Bookmark, Search } from "lucide-react";
import { SurahCover } from "@/components/listen/SurahCover";
import { useBookmarks } from "@/contexts/BookmarksContext";
import { useLastRead, useSurahs } from "@/hooks/use-quran-queries";
import Loading from "./loading";

/** The reading index: every surah, compact, with search and your marks. */
function ReadIndex() {
  const initial = useSearchParams().get("q")?.trim() ?? "";
  const [query, setQuery] = useState(initial);
  const { data: surahs = [], isLoading, isError, refetch } = useSurahs();
  const { marks } = useBookmarks();
  const lastRead = useLastRead();

  const fuse = useMemo(() => new Fuse(surahs, {
    keys: ["name_simple", "name_arabic", "translated_name.name"],
    threshold: 0.35,
    ignoreLocation: true,
  }), [surahs]);
  const q = query.trim();
  const list = !q ? surahs : /^\d{1,3}$/.test(q) ? surahs.filter((s) => s.id === Number(q)) : fuse.search(q).map((r) => r.item);
  const markedAyah = useMemo(() => new Map(marks.filter((m) => m.type === "ayah").map((m) => [m.surah_id, m.ayah_id])), [marks]);
  const lastSurah = lastRead ? surahs.find((s) => s.id === lastRead.last_read_surah) : undefined;

  if (isLoading) return <Loading />;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-6 md:px-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Read the Quran</h1>
          <p className="mt-1 text-sm text-muted-foreground">114 surahs, 6,236 verses, with translations and word-by-word meanings.</p>
        </div>
        <label className="relative block md:w-80">
          <span className="sr-only">Find a surah</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a surah by name or number"
            className="h-10 w-full rounded-full border border-border bg-muted/40 pl-9 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </div>

      {lastSurah && lastRead && !q && (
        <Link
          href={`/read/${lastSurah.id}?verse=${lastRead.last_read_ayah}`}
          className="mt-6 flex items-center gap-4 rounded-2xl border border-border p-4 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-muted"><BookOpen className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted-foreground">Continue reading</span>
            <span className="block truncate font-semibold text-foreground">{lastSurah.name_simple}, verse {lastRead.last_read_ayah}</span>
          </span>
        </Link>
      )}

      {isError ? (
        <div className="py-20 text-center">
          <p className="font-semibold">Couldn’t load the surah list</p>
          <p className="mt-1 text-sm text-muted-foreground">Check your connection, or open a surah you’ve downloaded.</p>
          <button type="button" onClick={() => refetch()} className="mt-5 h-10 rounded-full bg-foreground px-5 text-sm font-medium text-background">Try again</button>
        </div>
      ) : list.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">No surah matches “{q}”. Try another spelling or a number from 1 to 114.</p>
      ) : (
        <ul className="mt-6 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((surah) => {
            const mark = markedAyah.get(surah.id);
            return (
              <li key={surah.id} className="border-b border-border">
                <Link
                  href={`/read/${surah.id}${mark ? `?verse=${mark}` : ""}`}
                  className="flex items-center gap-3 rounded-lg px-1 py-3 outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="w-7 shrink-0 text-right text-sm tabular-nums text-muted-foreground">{surah.id}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-foreground">{surah.name_simple}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {surah.translated_name.name}, {surah.verses_count} verses
                    </span>
                    {mark && (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-foreground">
                        <Bookmark className="h-3 w-3 fill-current" aria-hidden />Marked at verse {mark}
                      </span>
                    )}
                  </span>
                  <SurahCover surah={surah} size="sm" className="aspect-video w-20 shrink-0 rounded-md" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function ReadPage() {
  return <Suspense fallback={<Loading />}><ReadIndex /></Suspense>;
}
