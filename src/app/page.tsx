/**
 * TilawaNow - A modern Quran platform.
 * Copyright (c) 2026 Muhammed Risvan.
 * Licensed under the GNU Affero General Public License v3.0.
 */

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, RotateCw } from "lucide-react";
import { SurahCard } from "@/components/listen/SurahCard";
import { CardGrid, Shelf } from "@/components/listen/Shelf";
import { ReciterPicker } from "@/components/listen/ReciterPicker";
import { useSurahActions } from "@/components/listen/useSurahActions";
import { useLastRead, useSurahs } from "@/hooks/use-quran-queries";
import { JUZ_SURAHS } from "@/lib/listen";
import { AVAILABLE_RECITERS, POPULAR_SURAHS, getReciterShortName, type Surah } from "@/lib/quran-api";
import { LISTEN_LATER_ID, removeFromPlaylist, removeListening } from "@/lib/user-data/model";
import { ReciterAvatar } from "@/components/listen/ReciterAvatar";
import { updateUserData, useUserData } from "@/lib/user-data/store";
import { cn } from "@/lib/utils";

type Filter = "all" | "short" | "meccan" | "medinan" | `juz-${number}`;

const POPULAR_IDS = [...POPULAR_SURAHS.map((s) => s.number), 2, 112, 19, 12];
const SHORT_SECONDS = 5 * 60;

const isMeccan = (surah: Surah) => surah.revelation_place.toLowerCase().startsWith("mak");

export default function HomeFeed() {
  const { data: surahs = [], isLoading, isError, refetch } = useSurahs();
  const { reciterId, durations, cardProps } = useSurahActions();
  const { listening, following, playlists } = useUserData();
  const lastRead = useLastRead();
  const [filter, setFilter] = useState<Filter>("all");

  const byId = useMemo(() => new Map(surahs.map((s) => [s.id, s])), [surahs]);

  const continueListening = useMemo(() => listening.flatMap((entry) => {
    const surah = byId.get(entry.surah_id);
    if (!surah) return [];
    const verse = Number(entry.verse_key.split(":")[1]);
    return [{ entry, surah, verse, progress: verse / surah.verses_count }];
  }).slice(0, 12), [listening, byId]);

  const listenLater = useMemo(() => (playlists.find((p) => p.id === LISTEN_LATER_ID)?.items ?? [])
    .flatMap((item) => { const surah = byId.get(item.surah_id); return surah ? [{ item, surah }] : []; }), [playlists, byId]);

  const reciters = useMemo(() => [
    ...following.flatMap((id) => AVAILABLE_RECITERS.filter((r) => r.id === id)),
    ...AVAILABLE_RECITERS.filter((r) => !following.includes(r.id)),
  ], [following]);

  const popular = useMemo(() => POPULAR_IDS.flatMap((id) => byId.get(id) ?? []), [byId]);

  // Shortest recitations first; by verse count until lengths load.
  const short = useMemo(() => {
    const length = (s: Surah) => durations?.[s.id] ?? s.verses_count * 8;
    return [...surahs].sort((a, b) => length(a) - length(b)).slice(0, 15);
  }, [surahs, durations]);

  const filtered = useMemo(() => {
    if (filter === "all") return surahs;
    if (filter === "meccan") return surahs.filter(isMeccan);
    if (filter === "medinan") return surahs.filter((s) => !isMeccan(s));
    if (filter === "short") {
      return surahs.filter((s) => (durations ? (durations[s.id] ?? Infinity) <= SHORT_SECONDS : s.verses_count <= 20));
    }
    const juz = Number(filter.slice(4));
    return JUZ_SURAHS[juz - 1].flatMap((id) => byId.get(id) ?? []);
  }, [filter, surahs, durations, byId]);

  const lastReadSurah = lastRead ? byId.get(lastRead.last_read_surah) : undefined;
  const juzValue = filter.startsWith("juz-") ? filter.slice(4) : "";

  const chip = (value: Filter, label: React.ReactNode) => (
    <button
      type="button"
      onClick={() => setFilter(value)}
      aria-pressed={filter === value}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        filter === value ? "bg-foreground text-background" : "bg-muted text-foreground hover:bg-muted/70",
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 pb-12 pt-2 md:px-6">
      {/* Filters */}
      <div className="sticky top-14 z-30 -mx-4 mb-6 bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:-mx-6 md:px-6">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
          <ReciterPicker className="shrink-0" />
          <span className="mx-1 h-6 w-px shrink-0 bg-border" aria-hidden />
          {chip("all", "All")}
          {chip("short", "Under 5 minutes")}
          {chip("meccan", <><span className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--cover-meccan-ink))]" aria-hidden />Meccan</>)}
          {chip("medinan", <><span className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--cover-medinan-ink))]" aria-hidden />Medinan</>)}
          <label className="relative shrink-0">
            <span className="sr-only">Juz</span>
            <select
              value={juzValue}
              onChange={(e) => setFilter(e.target.value ? (`juz-${e.target.value}` as Filter) : "all")}
              className={cn(
                "h-9 appearance-none rounded-lg px-3 pr-8 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                juzValue ? "bg-foreground text-background" : "bg-muted text-foreground",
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
      ) : filter === "all" ? (
        <div className="space-y-10">
          {lastReadSurah && lastRead && (
            <Link
              href={`/read/${lastReadSurah.id}?verse=${lastRead.last_read_ayah}`}
              className="flex items-center gap-4 rounded-2xl border border-border p-4 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-muted"><BookOpen className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-muted-foreground">Continue reading</span>
                <span className="block truncate font-semibold text-foreground">{lastReadSurah.name_simple}, verse {lastRead.last_read_ayah}</span>
              </span>
              <span className="hidden rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background sm:block">Open</span>
            </Link>
          )}

          {continueListening.length > 0 && (
            <Shelf title="Continue listening" action={{ label: "History", href: "/library" }}>
              {continueListening.map(({ entry, surah, verse, progress }) => {
                const props = cardProps(surah, entry.reciter_id);
                return (
                  <SurahCard
                    key={surah.id}
                    surah={surah}
                    {...props}
                    progress={progress}
                    detail={`${getReciterShortName(entry.reciter_id)}, verse ${verse} of ${surah.verses_count}`}
                    href={`/read/${surah.id}?verse=${verse}`}
                    onRemove={(s) => updateUserData((data) => removeListening(data, s.id))}
                  />
                );
              })}
            </Shelf>
          )}

          <section aria-labelledby="reciters-row">
            <div className="mb-3 flex items-center gap-2">
              <h2 id="reciters-row" className="text-xl font-bold tracking-tight text-foreground">{following.length ? "Your reciters" : "Reciters"}</h2>
              <Link href="/reciters" className="ml-2 rounded-full px-3 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">See all</Link>
            </div>
            <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 scrollbar-hide md:-mx-0 md:px-0">
              {reciters.map((reciter) => (
                <li key={reciter.id} className="w-24 shrink-0 md:w-28">
                  <Link href={`/reciters/${reciter.id}`} className="block rounded-xl text-center outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <ReciterAvatar reciterId={reciter.id} className="mx-auto w-full" />
                    <span className="mt-2 block truncate text-sm font-medium text-foreground">{reciter.short}</span>
                    <span className="block text-xs text-muted-foreground">{following.includes(reciter.id) ? "Following" : reciter.style}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {listenLater.length > 0 && (
            <Shelf title="Listen later" action={{ label: "See all", href: `/playlist/${LISTEN_LATER_ID}` }}>
              {listenLater.map(({ item, surah }) => (
                <SurahCard
                  key={`${surah.id}:${item.reciter_id}`}
                  surah={surah}
                  {...cardProps(surah, item.reciter_id)}
                  detail={getReciterShortName(item.reciter_id)}
                  onRemove={(s) => updateUserData((data) => removeFromPlaylist(data, LISTEN_LATER_ID, s.id, item.reciter_id))}
                  removeLabel="Remove from Listen later"
                />
              ))}
            </Shelf>
          )}

          <Shelf title="Popular">
            {popular.map((surah) => <SurahCard key={surah.id} surah={surah} {...cardProps(surah)} />)}
          </Shelf>

          <Shelf title="Short surahs">
            {short.map((surah) => <SurahCard key={surah.id} surah={surah} {...cardProps(surah)} />)}
          </Shelf>

          <section aria-labelledby="all-surahs">
            <h2 id="all-surahs" className="mb-4 text-xl font-bold tracking-tight text-foreground">All 114 surahs</h2>
            <CardGrid>
              {surahs.map((surah) => <SurahCard key={surah.id} surah={surah} {...cardProps(surah)} />)}
            </CardGrid>
          </section>
        </div>
      ) : (
        <section aria-live="polite">
          <p className="mb-4 text-sm text-muted-foreground">
            {filtered.length} {filtered.length === 1 ? "surah" : "surahs"}
            {filter === "short" && !durations ? ", by verse count while lengths load" : ""}
            {filter.startsWith("juz-") ? ` with verses in Juz ${filter.slice(4)}` : ""}
            {` with ${getReciterShortName(reciterId)}`}
          </p>
          <CardGrid>
            {filtered.map((surah) => <SurahCard key={surah.id} surah={surah} {...cardProps(surah)} />)}
          </CardGrid>
        </section>
      )}
    </div>
  );
}
