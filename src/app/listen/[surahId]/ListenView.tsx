"use client";

import { useMemo } from "react";
import Link from "next/link";
import { BookOpen, ListPlus, Loader2, Pause, Play, Share2 } from "lucide-react";
import { DownloadSurahButton } from "@/components/offline/DownloadSurahButton";
import { FollowButton } from "@/components/listen/FollowButton";
import { ReciterAvatar } from "@/components/listen/ReciterAvatar";
import { SurahCover } from "@/components/listen/SurahCover";
import { openSaveDialog } from "@/components/listen/SaveToPlaylistDialog";
import { useSurahActions } from "@/components/listen/useSurahActions";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { useSurahs } from "@/hooks/use-quran-queries";
import { formatLength } from "@/lib/listen";
import { getReciter, getReciterShortName, reciterDisplayName } from "@/lib/quran-api";
import { shareRecitation } from "@/lib/share";

/** The page a shared link opens: one recitation, ready to play. */
export default function ListenView({ surahId, reciterId, verse }: { surahId: number; reciterId: number; verse?: number }) {
  const { data: surahs = [], isLoading } = useSurahs();
  const { durations, play, cardProps } = useSurahActions(reciterId);
  const { togglePlay } = useAudioPlayer();
  const surah = surahs.find((s) => s.id === surahId);
  const startVerse = surah && verse && verse > 1 && verse <= surah.verses_count ? verse : undefined;
  const upNext = useMemo(() => surahs.filter((s) => s.id > surahId).slice(0, 8), [surahs, surahId]);

  if (!surahId || (!isLoading && !surah)) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-xl font-semibold">This link doesn’t point to a surah</h1>
        <p className="mt-2 text-sm text-muted-foreground">Check the link, or find the surah from the home page.</p>
        <Link href="/" className="mt-6 inline-flex h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background">Go home</Link>
      </div>
    );
  }
  if (!surah) return <div className="mx-auto aspect-video w-full max-w-4xl animate-pulse rounded-2xl bg-muted" aria-label="Loading" />;

  const props = cardProps(surah);
  const length = durations?.[surah.id];

  return (
    <div className="mx-auto grid w-full max-w-[1600px] gap-8 px-4 pb-12 pt-4 md:px-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <main className="min-w-0">
        <div className="relative">
          <SurahCover surah={surah} size="lg" className="aspect-video w-full rounded-2xl" />
          {length ? <span className="absolute bottom-3 right-3 rounded-md bg-black/75 px-2 py-0.5 text-sm font-medium tabular-nums text-white">{formatLength(length)}</span> : null}
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          {surah.name_simple}{startVerse ? `, from verse ${startVerse}` : ""}
        </h1>
        <p className="text-muted-foreground">{surah.translated_name.name}, {surah.verses_count} verses, revealed in {surah.revelation_place.toLowerCase().startsWith("mak") ? "Makkah" : "Madinah"}</p>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link href={`/reciters/${reciterId}`} className="flex min-w-0 items-center gap-3 rounded-full pr-2 outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ReciterAvatar reciterId={reciterId} className="h-11 w-11" />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-foreground">{reciterDisplayName(reciterId)}</span>
              <span className="block text-xs text-muted-foreground">{getReciter(reciterId)?.style}</span>
            </span>
          </Link>
          <FollowButton reciterId={reciterId} />
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (props.isCurrent ? togglePlay() : void play(surah, startVerse ? `${surah.id}:${startVerse}` : undefined, reciterId))}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {props.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : props.isCurrent && props.isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
            {props.isCurrent && props.isPlaying ? "Pause" : startVerse ? `Play from verse ${startVerse}` : "Play"}
          </button>
          <button type="button" onClick={() => openSaveDialog({ surahId: surah.id, reciterId, surahName: surah.name_simple })} className="inline-flex h-10 items-center gap-2 rounded-full bg-muted px-4 text-sm font-medium">
            <ListPlus className="h-4 w-4" />Save
          </button>
          <button type="button" onClick={() => void shareRecitation(surah.name_simple, surah.id, reciterId, startVerse)} className="inline-flex h-10 items-center gap-2 rounded-full bg-muted px-4 text-sm font-medium">
            <Share2 className="h-4 w-4" />Share
          </button>
          <Link href={`/read/${surah.id}${startVerse ? `?verse=${startVerse}` : ""}`} className="inline-flex h-10 items-center gap-2 rounded-full bg-muted px-4 text-sm font-medium">
            <BookOpen className="h-4 w-4" />Read along
          </Link>
          <DownloadSurahButton surahId={surah.id} surahName={surah.name_simple} reciterId={reciterId} className="border-0 bg-muted px-4 text-sm font-medium hover:bg-muted/70 [&_span]:text-sm" />
        </div>
      </main>

      {upNext.length > 0 && (
        <aside aria-labelledby="more-from">
          <h2 id="more-from" className="mb-3 font-semibold text-foreground">More from {getReciterShortName(reciterId)}</h2>
          <ul className="space-y-2">
            {upNext.map((s) => (
              <li key={s.id}>
                <Link href={`/listen/${s.id}?reciter=${reciterId}`} className="flex gap-3 rounded-lg p-1 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="relative shrink-0">
                    <SurahCover surah={s} size="sm" className="aspect-video w-40 rounded-lg" />
                    {durations?.[s.id] ? <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 text-[11px] font-medium tabular-nums text-white">{formatLength(durations[s.id])}</span> : null}
                  </span>
                  <span className="min-w-0 py-0.5">
                    <span className="block truncate text-sm font-semibold text-foreground">{s.id}. {s.name_simple}</span>
                    <span className="block truncate text-xs text-muted-foreground">{s.translated_name.name}</span>
                    <span className="block text-xs text-muted-foreground">{s.verses_count} verses</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}
