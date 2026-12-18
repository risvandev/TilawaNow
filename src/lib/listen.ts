"use client";

/**
 * Listening: the preferred reciter, recitation lengths, and starting a surah
 * in the global player from anywhere (home feed, search, library) without
 * opening the reader first.
 */
import { useCallback, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  DEFAULT_RECITER_ID,
  RECITER_CHANGED_EVENT,
  type Surah,
  type Verse,
  chapterVerseAudiosUrl,
  fetchVerses,
  getPreferredReciterId,
  resolveVerseAudioUrl,
} from "@/lib/quran-api";
import { QURAN_KEYS } from "@/hooks/use-quran-queries";
import { getReaderSettings } from "@/lib/offline/downloads";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";

// --- Preferred reciter -----------------------------------------------------

const subscribeReciter = (onChange: () => void) => {
  const onStorage = (event: StorageEvent) => { if (event.key === "reciterId") onChange(); };
  window.addEventListener(RECITER_CHANGED_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(RECITER_CHANGED_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
};

export function usePreferredReciter(): number {
  return useSyncExternalStore(subscribeReciter, getPreferredReciterId, () => DEFAULT_RECITER_ID);
}

// --- Recitation lengths ----------------------------------------------------

/** Seconds per surah for one reciter, from the Quran.com audio CDN (one ~20 KB request). */
export async function fetchRecitationDurations(reciterId: number): Promise<Record<number, number>> {
  const response = await fetch(`https://api.qurancdn.com/api/qdc/audio/reciters/${reciterId}/audio_files`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Could not load recitation lengths");
  const data = await response.json();
  const out: Record<number, number> = {};
  for (const file of data.audio_files ?? []) {
    if (Number.isInteger(file.chapter_id) && file.duration > 0) out[file.chapter_id] = Math.round(file.duration / 1000);
  }
  return out;
}

export function useRecitationDurations(reciterId: number) {
  return useQuery({
    queryKey: ["recitation-durations", reciterId],
    queryFn: () => fetchRecitationDurations(reciterId),
    staleTime: 1000 * 60 * 60 * 24 * 7,
    gcTime: 1000 * 60 * 60 * 24 * 7,
    retry: 1,
  });
}

/** 95 → "1:35", 1996 → "33:16", 4000 → "1:06:40": the way video lengths are shown. */
export function formatLength(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** "33 min", "1 hr 6 min", "45 sec": for prose. */
export function describeLength(seconds: number) {
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} sec`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

// --- Juz -------------------------------------------------------------------

/** Surahs that have verses in each juz (index 0 = Juz 1). */
export const JUZ_SURAHS: number[][] = [
  [1, 2], [2], [2, 3], [3, 4], [4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10, 11], [11, 12], [12, 13, 14],
  [15, 16], [17, 18], [18, 19, 20], [21, 22], [23, 24, 25], [25, 26, 27], [27, 28, 29], [29, 30, 31, 32, 33],
  [33, 34, 35, 36], [36, 37, 38, 39], [39, 40, 41], [41, 42, 43, 44, 45], [46, 47, 48, 49, 50, 51],
  [51, 52, 53, 54, 55, 56, 57], [58, 59, 60, 61, 62, 63, 64, 65, 66], [67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77],
  Array.from({ length: 37 }, (_, i) => 78 + i),
];

// --- Playing a surah from anywhere -----------------------------------------

type AudioVerse = Pick<Verse, "id" | "verse_number" | "verse_key" | "text_uthmani"> & Partial<Verse> & {
  audio?: { url: string; segments?: number[][] };
};

// Same request the reader and offline downloads use, so saved surahs play offline.
async function fetchAudioVerses(surahId: number, reciterId: number): Promise<AudioVerse[]> {
  const response = await fetch(chapterVerseAudiosUrl(surahId, reciterId, 300), { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error("Could not load the recitation");
  const data = await response.json();
  if (!Array.isArray(data.verses) || data.verses.length === 0) throw new Error("Could not load the recitation");
  return data.verses;
}

/**
 * Returns play(surah) which loads the recitation with the reader's text and
 * translation (for the full player's captions) and starts it. Must be called
 * from a click so mobile browsers allow audio.
 */
export function usePlaySurah() {
  const queryClient = useQueryClient();
  const { playSurah, unlockAudio } = useAudioPlayer();
  const [pendingSurahId, setPendingSurahId] = useState<number | null>(null);

  const play = useCallback(async (surah: Surah, startVerseKey?: string, reciterOverride?: number) => {
    unlockAudio();
    setPendingSurahId(surah.id);
    const reciterId = reciterOverride ?? getPreferredReciterId();
    const { translationId, script, wbwLanguage } = getReaderSettings();
    try {
      const [audioVerses, textVerses] = await Promise.all([
        queryClient.fetchQuery({
          queryKey: ["listen-audio", surah.id, reciterId],
          queryFn: () => fetchAudioVerses(surah.id, reciterId),
          staleTime: 1000 * 60 * 60,
        }),
        queryClient.fetchQuery({
          queryKey: QURAN_KEYS.verses(surah.id, translationId, script, wbwLanguage),
          queryFn: () => fetchVerses(surah.id, translationId, 1, 300, script, wbwLanguage),
          staleTime: 1000 * 60 * 60,
        }).catch(() => ({ verses: [] as Verse[] })),
      ]);
      const byKey = new Map(textVerses.verses.map((v) => [v.verse_key, v]));
      const playlist = audioVerses
        .filter((v) => v.audio?.url)
        .map((v) => ({
          ...(v as Verse),
          ...byKey.get(v.verse_key),
          audio: { url: resolveVerseAudioUrl(v.audio!.url), segments: v.audio!.segments ?? [] },
        }));
      if (playlist.length === 0) throw new Error("empty");
      playSurah(surah, playlist, startVerseKey);
    } catch {
      toast.error(navigator.onLine
        ? `Couldn't load ${surah.name_simple}. Try again.`
        : `${surah.name_simple} isn't downloaded with this reciter. Connect to the internet to play it.`);
    } finally {
      setPendingSurahId(null);
    }
  }, [queryClient, playSurah, unlockAudio]);

  return { play, pendingSurahId };
}

// --- Which reciter is playing ----------------------------------------------

// Folder of each reciter's verse audio on verses.quran.com.
const RECITER_AUDIO_FOLDERS: [string, number][] = [
  ["Alafasy/", 7], ["AbdulBaset/Murattal/", 2], ["AbdulBaset/Mujawwad/", 1], ["Shatri/", 4],
  ["Sudais/", 3], ["Rifai/", 5], ["Shuraym/", 10], ["Minshawi/Murattal/", 9],
];

/** The reciter of a verse audio URL, or null when it isn't one of ours. */
export function reciterFromAudioUrl(url: string | undefined | null): number | null {
  if (!url) return null;
  const path = url.replace(/^https?:\/\/[^/]+\//, "").replace(/^\/+/, "");
  return RECITER_AUDIO_FOLDERS.find(([folder]) => path.startsWith(folder))?.[1] ?? null;
}
