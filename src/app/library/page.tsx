"use client";

import { useMemo } from "react";
import Link from "next/link";
import { BookmarkCheck, ChevronRight, Download, Flame, History, Loader2, Pause, Play, RotateCcw } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { SurahCard } from "@/components/listen/SurahCard";
import { CardGrid } from "@/components/listen/Shelf";
import { useSurahActions } from "@/components/listen/useSurahActions";
import { useBookmarks } from "@/contexts/BookmarksContext";
import { useDownloads } from "@/contexts/DownloadsContext";
import { useKhatmah } from "@/contexts/KhatmahContext";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { useSurahs } from "@/hooks/use-quran-queries";
import { getReciterShortName } from "@/lib/quran-api";
import { removeListening } from "@/lib/user-data/model";
import { updateUserData, useUserData } from "@/lib/user-data/store";

const KHATMAH_TOTAL_SURAHS = 114;

export default function LibraryPage() {
  const { data: surahs = [] } = useSurahs();
  const { cardProps } = useSurahActions();
  const { listening } = useUserData();
  const { marks, userStats } = useBookmarks();
  const { records } = useDownloads();
  const { isKhatmahActive, currentProgress, isLoading: khatmahLoading, startKhatmah, stopKhatmah, restartKhatmah } = useKhatmah();
  const { unlockAudio } = useAudioPlayer();

  const byId = useMemo(() => new Map(surahs.map((s) => [s.id, s])), [surahs]);
  const history = useMemo(() => listening.flatMap((entry) => {
    const surah = byId.get(entry.surah_id);
    return surah ? [{ entry, surah, verse: Number(entry.verse_key.split(":")[1]) }] : [];
  }), [listening, byId]);

  const surahMark = marks.find((m) => m.type === "surah");
  const ayahMarks = marks.filter((m) => m.type === "ayah");
  const khatmahSurah = currentProgress ? byId.get(currentProgress.surah_id) : undefined;

  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 pb-12 pt-6 md:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Library</h1>
      <p className="mt-1 text-sm text-muted-foreground">Everything here is saved on this device.</p>

      {/* Progress and Khatmah */}
      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Link href="/dashboard" className="group flex items-center gap-5 rounded-2xl border border-border p-5 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring">
          <Flame className="h-8 w-8 shrink-0 text-foreground" aria-hidden />
          <div className="grid flex-1 grid-cols-3 gap-4">
            <Stat value={userStats.currentStreak} label="day streak" />
            <Stat value={userStats.totalAyahsRead} label="ayahs read" />
            <Stat value={userStats.totalActiveDays} label="active days" />
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground group-hover:text-foreground" aria-label="See your progress" />
        </Link>

        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border p-5">
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold text-foreground">Khatmah</h2>
            <p className="text-sm text-muted-foreground">
              {khatmahSurah && currentProgress
                ? `Listening through the whole Quran in order. You’re at ${khatmahSurah.name_simple} ${currentProgress.verse_key}, surah ${khatmahSurah.id} of ${KHATMAH_TOTAL_SURAHS}.`
                : "Listen through the whole Quran in order, from Al-Fatihah to An-Nas. Your place is saved as you go."}
            </p>
            {currentProgress && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div className="h-full bg-foreground" style={{ width: `${(currentProgress.surah_id / KHATMAH_TOTAL_SURAHS) * 100}%` }} />
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {currentProgress && (
              <AlertDialog>
                <AlertDialogTrigger className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring" aria-label="Start Khatmah over">
                  <RotateCcw className="h-4 w-4" />
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Start your Khatmah over?</AlertDialogTitle>
                    <AlertDialogDescription>Your place in the Khatmah is cleared and the next one starts at Al-Fatihah. Reading history and marks are kept.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep my place</AlertDialogCancel>
                    <AlertDialogAction onClick={() => restartKhatmah()}>Start over</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            <button
              type="button"
              disabled={khatmahLoading}
              onClick={() => {
                if (isKhatmahActive) stopKhatmah();
                else { unlockAudio(); void startKhatmah(); }
              }}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
            >
              {khatmahLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : isKhatmahActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isKhatmahActive ? "Pause Khatmah" : currentProgress ? "Resume Khatmah" : "Start Khatmah"}
            </button>
          </div>
        </div>
      </div>

      {/* Listening history */}
      <section className="mt-12" aria-labelledby="history">
        <div className="mb-4 flex items-center gap-3">
          <History className="h-5 w-5" aria-hidden />
          <h2 id="history" className="text-xl font-bold tracking-tight text-foreground">History</h2>
          {history.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger className="ml-auto rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                Clear history
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear listening history?</AlertDialogTitle>
                  <AlertDialogDescription>Removes {history.length} {history.length === 1 ? "surah" : "surahs"} from History and Continue listening on this device. Reading progress, marks and downloads aren’t affected.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => updateUserData((data) => ({ ...data, listening: [] }))}>Clear history</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
        {history.length === 0 ? (
          <Empty>
            Surahs you listen to appear here, so you can carry on from the same verse. <Link href="/" className="font-medium text-foreground underline underline-offset-4">Find something to listen to</Link>
          </Empty>
        ) : (
          <CardGrid>
            {history.map(({ entry, surah, verse }) => (
              <SurahCard
                key={surah.id}
                surah={surah}
                {...cardProps(surah, entry.reciter_id)}
                progress={verse / surah.verses_count}
                detail={`${getReciterShortName(entry.reciter_id)}, ${formatWhen(entry.listened_at)}`}
                href={`/read/${surah.id}?verse=${verse}`}
                onRemove={(s) => updateUserData((data) => removeListening(data, s.id))}
              />
            ))}
          </CardGrid>
        )}
      </section>

      {/* Marks */}
      <section className="mt-12" aria-labelledby="marks">
        <div className="mb-4 flex items-center gap-3">
          <BookmarkCheck className="h-5 w-5" aria-hidden />
          <h2 id="marks" className="text-xl font-bold tracking-tight text-foreground">Marks</h2>
        </div>
        {marks.length === 0 ? (
          <Empty>Tap Mark beside a verse in the reader to keep your place. One mark per surah.</Empty>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
            {surahMark && byId.get(surahMark.surah_id) && (
              <MarkRow href={`/read/${surahMark.surah_id}`} title={`${byId.get(surahMark.surah_id)!.name_simple}`} detail="Marked surah" />
            )}
            {ayahMarks.map((mark) => {
              const surah = byId.get(mark.surah_id);
              return (
                <MarkRow
                  key={mark.id}
                  href={`/read/${mark.surah_id}?verse=${mark.ayah_id}`}
                  title={`${surah?.name_simple ?? `Surah ${mark.surah_id}`}, verse ${mark.ayah_id}`}
                  detail={`Marked ${formatWhen(mark.created_at)}`}
                />
              );
            })}
          </ul>
        )}
      </section>

      {/* Downloads */}
      <Link href="/downloads" className="group mt-12 flex items-center gap-4 rounded-2xl border border-border p-5 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring">
        <Download className="h-5 w-5" aria-hidden />
        <span className="flex-1">
          <span className="block font-semibold text-foreground">Downloads</span>
          <span className="block text-sm text-muted-foreground">
            {records.length ? `${records.length} ${records.length === 1 ? "surah" : "surahs"} saved for offline listening` : "Save surahs to read and listen without internet"}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-foreground" aria-hidden />
      </Link>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="text-2xl font-bold tabular-nums text-foreground">{value.toLocaleString()}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-border px-5 py-8 text-sm text-muted-foreground">{children}</p>;
}

function MarkRow({ href, title, detail }: { href: string; title: string; detail: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-4 px-5 py-4 outline-none hover:bg-muted/40 focus-visible:bg-muted/40">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-foreground">{title}</span>
          <span className="block text-sm text-muted-foreground">{detail}</span>
        </span>
        <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

function formatWhen(iso: string) {
  const date = new Date(iso);
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}
