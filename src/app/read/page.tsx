"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Fuse from "fuse.js";
import { BookOpen, Headphones, RotateCcw, RotateCw, Search, X } from "lucide-react";
import { SurahCover } from "@/components/listen/SurahCover";
import { CardGrid, Shelf } from "@/components/listen/Shelf";
import { useSurahActions } from "@/components/listen/useSurahActions";
import { ReadCard, pageCount, pagesLabel } from "@/components/read/ReadCard";
import { useBookmarks } from "@/contexts/BookmarksContext";
import { useLastRead, useSurahs } from "@/hooks/use-quran-queries";
import { JUZ_SURAHS } from "@/lib/listen";
import type { Surah } from "@/lib/quran-api";
import { cn } from "@/lib/utils";

type Filter = "all" | "recent" | "marked" | "short" | "meccan" | "medinan" | `juz-${number}`;
type Order = "mushaf" | "revelation" | "shortest";

/** Where each juz begins. */
const JUZ_START = [
  "1:1", "2:142", "2:253", "3:93", "4:24", "4:148", "5:82", "6:111", "7:88", "8:41",
  "9:93", "11:6", "12:53", "15:1", "17:1", "18:75", "21:1", "23:1", "25:21", "27:56",
  "29:46", "33:31", "36:28", "39:32", "41:47", "46:1", "51:31", "58:1", "67:1", "78:1",
];

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const toArabic = (n: number) => String(n).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]);
const isMeccan = (surah: Surah) => surah.revelation_place.toLowerCase().startsWith("mak");
const verseOf = (key: string | null | undefined) => Number(key?.split(":")[1] ?? 0) || undefined;

function ReadIndex() {
  const initial = useSearchParams().get("q")?.trim() ?? "";
  const [query, setQuery] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [order, setOrder] = useState<Order>("mushaf");
  const { data: surahs = [], isLoading, isError, refetch } = useSurahs();
  const { marks, readingHistory, isMarked, toggleMark } = useBookmarks();
  const { cardProps, play } = useSurahActions();
  const lastRead = useLastRead();

  const byId = useMemo(() => new Map(surahs.map((s) => [s.id, s])), [surahs]);
  const readTo = useMemo(() => new Map(readingHistory.map((h) => [h.surah_id, verseOf(h.verse_key)])), [readingHistory]);
  const markedVerse = useMemo(() => {
    const map = new Map<number, number>();
    for (const m of marks) if (m.type === "ayah" && m.ayah_id && !map.has(m.surah_id)) map.set(m.surah_id, m.ayah_id);
    return map;
  }, [marks]);

  const fuse = useMemo(() => new Fuse(surahs, {
    keys: ["name_simple", "name_arabic", "translated_name.name"],
    threshold: 0.25,
    ignoreLocation: true,
  }), [surahs]);

  const onListen = useCallback((surah: Surah) => { void play(surah); }, [play]);
  const onToggleSurahMark = useCallback((surah: Surah) => { void toggleMark(surah.id, null, "surah"); }, [toggleMark]);

  const card = (surah: Surah) => {
    const props = cardProps(surah);
    return (
      <ReadCard
        key={surah.id}
        surah={surah}
        readTo={readTo.get(surah.id)}
        markedVerse={markedVerse.get(surah.id)}
        surahMarked={isMarked(surah.id, null, "surah")}
        saved={props.download === "saved"}
        onListen={onListen}
        onToggleSurahMark={onToggleSurahMark}
        onDownload={props.onDownload ? (s) => props.onDownload?.(s, props.reciterId) : undefined}
      />
    );
  };

  const q = query.trim();
  const list = useMemo(() => {
    let items: Surah[];
    if (q) items = /^\d{1,3}$/.test(q) ? surahs.filter((s) => s.id === Number(q)) : fuse.search(q).map((r) => r.item);
    else if (filter === "recent") items = readingHistory.flatMap((h) => byId.get(h.surah_id) ?? []);
    else if (filter === "marked") {
      const ids = new Set(marks.map((m) => m.surah_id));
      items = surahs.filter((s) => ids.has(s.id));
    } else if (filter === "short") items = surahs.filter((s) => pageCount(s) === 1);
    else if (filter === "meccan") items = surahs.filter(isMeccan);
    else if (filter === "medinan") items = surahs.filter((s) => !isMeccan(s));
    else if (filter.startsWith("juz-")) items = JUZ_SURAHS[Number(filter.slice(4)) - 1].flatMap((id) => byId.get(id) ?? []);
    else items = surahs;
    if (q || filter === "recent") return items;
    if (order === "revelation") return [...items].sort((a, b) => a.revelation_order - b.revelation_order);
    if (order === "shortest") return [...items].sort((a, b) => a.verses_count - b.verses_count);
    return items;
  }, [q, filter, order, surahs, fuse, readingHistory, marks, byId]);

  const recent = useMemo(() => readingHistory.flatMap((h) => byId.get(h.surah_id) ?? []).slice(0, 12), [readingHistory, byId]);
  const markedSurahs = useMemo(() => {
    const seen = new Set<number>();
    return marks.flatMap((m) => (seen.has(m.surah_id) ? [] : (seen.add(m.surah_id), byId.get(m.surah_id) ?? [])));
  }, [marks, byId]);
  const lastSurah = lastRead ? byId.get(lastRead.last_read_surah) : undefined;
  const juzValue = filter.startsWith("juz-") ? filter.slice(4) : "";
  const browsing = filter === "all" && !q;

  const chip = (value: Filter, label: React.ReactNode) => (
    <button
      type="button"
      onClick={() => { setFilter(value); setQuery(""); }}
      aria-pressed={filter === value && !q}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        filter === value && !q ? "bg-foreground text-background" : "bg-muted text-foreground hover:bg-muted/70",
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 pb-12 pt-2 md:px-6">
      <h1 className="sr-only">Read the Quran</h1>
      {/* Filters */}
      <div className="sticky top-14 z-30 -mx-4 mb-6 bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:-mx-6 md:px-6">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
          <label className="relative shrink-0">
            <span className="sr-only">Find a surah</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a surah"
              className="h-9 w-44 rounded-lg bg-muted pl-9 pr-8 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:w-56"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-foreground">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </label>
          <span className="mx-1 h-6 w-px shrink-0 bg-border" aria-hidden />
          {chip("all", "All")}
          {readingHistory.length > 0 && chip("recent", "Recently read")}
          {marks.length > 0 && chip("marked", "Marked")}
          {chip("short", "One page")}
          {chip("meccan", <><span className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--cover-meccan-ink))]" aria-hidden />Meccan</>)}
          {chip("medinan", <><span className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--cover-medinan-ink))]" aria-hidden />Medinan</>)}
          <label className="relative shrink-0">
            <span className="sr-only">Juz</span>
            <select
              value={juzValue}
              onChange={(e) => { setQuery(""); setFilter(e.target.value ? (`juz-${e.target.value}` as Filter) : "all"); }}
              className={cn(
                "h-9 appearance-none rounded-lg px-3 pr-8 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                juzValue && !q ? "bg-foreground text-background" : "bg-muted text-foreground",
              )}
            >
              <option value="">Juz</option>
              {JUZ_SURAHS.map((_, i) => <option key={i + 1} value={i + 1}>Juz {i + 1}</option>)}
            </select>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs" aria-hidden>▾</span>
          </label>
        </div>
      </div>

      {isError ? (
        <div className="mx-auto max-w-md py-24 text-center">
          <p className="text-lg font-semibold text-foreground">Couldn’t load the surah list</p>
          <p className="mt-2 text-sm text-muted-foreground">Check your connection, or open a surah you’ve downloaded.</p>
          <div className="mt-6 flex justify-center gap-3">
            <button type="button" onClick={() => refetch()} className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background">
              <RotateCw className="h-4 w-4" />Try again
            </button>
            <Link href="/downloads" className="inline-flex h-10 items-center rounded-full bg-muted px-5 text-sm font-medium">Your downloads</Link>
          </div>
        </div>
      ) : isLoading ? (
        <CardGrid>
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} aria-hidden>
              <div className="aspect-video animate-pulse rounded-xl bg-muted" />
              <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-muted" />
              <div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </CardGrid>
      ) : (
        <div className="space-y-10">
          {browsing && lastSurah && lastRead && (
            <ContinueHero surah={lastSurah} verse={lastRead.last_read_ayah} onListen={onListen} />
          )}

          {browsing && recent.length > 1 && (
            <Shelf title="Recently read">{recent.map(card)}</Shelf>
          )}

          {browsing && markedSurahs.length > 0 && (
            <Shelf title="Marked">{markedSurahs.map(card)}</Shelf>
          )}

          {browsing && (
            <Shelf title="Read by juz">
              {JUZ_START.map((start, i) => {
                const [s, v] = start.split(":").map(Number);
                const surah = byId.get(s);
                return (
                  <Link
                    key={start}
                    href={v > 1 ? `/read/${s}?verse=${v}` : `/read/${s}`}
                    className="group block min-w-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="relative isolate grid aspect-video place-items-center overflow-hidden rounded-xl bg-muted text-foreground [container-type:inline-size]">
                      <span aria-hidden className="absolute -right-[4%] top-1/2 -z-10 -translate-y-[55%] font-calligraphy text-[70cqi] leading-none opacity-[0.07]">{toArabic(i + 1)}</span>
                      <span dir="rtl" aria-hidden className="font-calligraphy text-[15cqi] leading-none">الجزء {toArabic(i + 1)}</span>
                      <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-medium text-white">
                        {JUZ_SURAHS[i].length === 1 ? "1 surah" : `${JUZ_SURAHS[i].length} surahs`}
                      </span>
                    </div>
                    <p className="mt-3 text-[15px] font-semibold text-foreground">Juz {i + 1}</p>
                    <p className="truncate text-sm text-muted-foreground">Starts at {surah?.name_simple ?? `surah ${s}`} {s}:{v}</p>
                  </Link>
                );
              })}
            </Shelf>
          )}

          <section aria-labelledby="surah-grid">
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <h2 id="surah-grid" className="text-xl font-bold tracking-tight text-foreground">
                {q ? `Results for “${q}”` : browsing ? "All 114 surahs" : `${list.length} ${list.length === 1 ? "surah" : "surahs"}`}
              </h2>
              {!q && filter !== "recent" && (
                <div className="ml-auto flex gap-1" role="group" aria-label="Order">
                  {([["mushaf", "In order"], ["revelation", "Revelation order"], ["shortest", "Shortest first"]] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setOrder(value)}
                      aria-pressed={order === value}
                      className={cn(
                        "h-8 rounded-full px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        order === value ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {list.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">
                {q ? `No surah matches “${q}”. Try another spelling or a number from 1 to 114.` : "Nothing here yet."}
              </p>
            ) : (
              <CardGrid>{list.map(card)}</CardGrid>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

/** The surah you were reading, large, the way a video page leads. */
function ContinueHero({ surah, verse, onListen }: { surah: Surah; verse: number; onListen: (surah: Surah) => void }) {
  const started = verse > 1;
  const progress = started ? Math.min(1, verse / surah.verses_count) : 0;
  const href = started ? `/read/${surah.id}?verse=${verse}` : `/read/${surah.id}`;
  return (
    <section aria-label="Continue reading" className="grid gap-5 md:grid-cols-[minmax(0,26rem)_1fr] md:items-center lg:gap-8">
      <Link href={href} className="block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Continue ${surah.name_simple} at verse ${verse}`}>
        <SurahCover surah={surah} size="lg" className="aspect-video rounded-2xl">
          <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-medium text-white">{pagesLabel(surah)}</span>
          <span className="absolute inset-x-0 bottom-0 h-1.5 bg-black/25" aria-hidden>
            <span className="block h-full bg-current" style={{ width: `${Math.round(progress * 100)}%` }} />
          </span>
        </SurahCover>
      </Link>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{started ? "Continue reading" : "Last opened"}</p>
        <h2 className="mt-1 text-3xl font-bold tracking-tight text-foreground md:text-4xl">{surah.name_simple}</h2>
        <p className="mt-1 text-muted-foreground">
          {surah.translated_name.name}, {started ? `verse ${verse} of ${surah.verses_count}` : `${surah.verses_count} verses, ${pagesLabel(surah)}`}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={href} className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <BookOpen className="h-4 w-4" />{started ? `Continue at verse ${verse}` : "Read"}
          </Link>
          <button type="button" onClick={() => onListen(surah)} className="inline-flex h-10 items-center gap-2 rounded-full bg-muted px-5 text-sm font-medium outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring">
            <Headphones className="h-4 w-4" />Listen
          </button>
          {started && (
            <Link href={`/read/${surah.id}`} className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <RotateCcw className="h-4 w-4" />Start over
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

export default function ReadPage() {
  return <Suspense fallback={null}><ReadIndex /></Suspense>;
}
