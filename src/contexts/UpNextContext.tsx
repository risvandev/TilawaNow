"use client";

/**
 * What plays after the current surah: a queue of recitations (from "Play
 * next", "Add to queue" or a playlist), then, with autoplay on, the next
 * surah by the same reciter.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { useKhatmah } from "@/contexts/KhatmahContext";
import { QURAN_KEYS } from "@/hooks/use-quran-queries";
import { reciterFromAudioUrl, usePlaySurah } from "@/lib/listen";
import { type Surah, fetchSurahs, getPreferredReciterId } from "@/lib/quran-api";

export interface QueueItem {
  surahId: number;
  reciterId: number;
}

interface UpNextContextType {
  queue: QueueItem[];
  /** Where the queue came from, e.g. a playlist's name. */
  source: string | null;
  autoplay: boolean;
  setAutoplay: (on: boolean) => void;
  /** What plays when the current surah ends, if anything. */
  next: QueueItem | null;
  /** Plays the first item now and queues the rest, replacing the queue. */
  playAll: (items: QueueItem[], source?: string) => Promise<void>;
  playNext: (item: QueueItem) => void;
  addToQueue: (item: QueueItem) => void;
  removeAt: (index: number) => void;
  clear: () => void;
  /** Starts the next item now. */
  skip: () => Promise<void>;
}

const UpNextContext = createContext<UpNextContextType | undefined>(undefined);
const AUTOPLAY_KEY = "tilawa_autoplay";

export function useUpNext() {
  const context = useContext(UpNextContext);
  if (!context) throw new Error("useUpNext must be used within UpNextProvider");
  return context;
}

export function UpNextProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { onPlaylistEnd, currentSurah, currentVerse, loopMode } = useAudioPlayer();
  const { isKhatmahActive } = useKhatmah();
  const { play } = usePlaySurah();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [source, setSource] = useState<string | null>(null);
  const [autoplay, setAutoplayState] = useState(true);

  useEffect(() => {
    setAutoplayState(localStorage.getItem(AUTOPLAY_KEY) !== "false");
  }, []);

  const setAutoplay = useCallback((on: boolean) => {
    setAutoplayState(on);
    localStorage.setItem(AUTOPLAY_KEY, String(on));
  }, []);

  const currentReciter = reciterFromAudioUrl(currentVerse?.audio?.url);
  const currentSurahId = currentSurah?.id;
  const next = useMemo<QueueItem | null>(() => queue[0]
    ?? (autoplay && currentSurahId && currentSurahId < 114
      ? { surahId: currentSurahId + 1, reciterId: currentReciter ?? getPreferredReciterId() }
      : null), [queue, autoplay, currentSurahId, currentReciter]);

  const surahById = useCallback(async (id: number): Promise<Surah | undefined> => {
    const surahs = await queryClient.fetchQuery({ queryKey: QURAN_KEYS.surahs, queryFn: fetchSurahs, staleTime: 86_400_000 });
    return surahs.find((s) => s.id === id);
  }, [queryClient]);

  const start = useCallback(async (item: QueueItem) => {
    const surah = await surahById(item.surahId);
    if (surah) await play(surah, undefined, item.reciterId);
  }, [surahById, play]);

  const playAll = useCallback(async (items: QueueItem[], from?: string) => {
    if (!items.length) return;
    setQueue(items.slice(1));
    setSource(items.length > 1 ? from ?? null : null);
    await start(items[0]);
  }, [start]);

  const describe = useCallback(async (item: QueueItem) => (await surahById(item.surahId))?.name_simple ?? `Surah ${item.surahId}`, [surahById]);

  const playNext = useCallback((item: QueueItem) => {
    setQueue((q) => [item, ...q]);
    void describe(item).then((name) => toast.success(`${name} will play next`));
  }, [describe]);

  const addToQueue = useCallback((item: QueueItem) => {
    setQueue((q) => [...q, item]);
    void describe(item).then((name) => toast.success(`Added ${name} to the queue`));
  }, [describe]);

  const removeAt = useCallback((index: number) => setQueue((q) => q.filter((_, i) => i !== index)), []);
  const clear = useCallback(() => { setQueue([]); setSource(null); }, []);

  // Read the latest values when a surah ends.
  const latest = useRef({ next, queue, isKhatmahActive, loopMode });
  latest.current = { next, queue, isKhatmahActive, loopMode };

  const skip = useCallback(async () => {
    const { next: item, queue: q } = latest.current;
    if (!item) return;
    if (q.length) {
      setQueue(q.slice(1));
      if (q.length === 1) setSource(null);
    }
    await start(item);
  }, [start]);

  useEffect(() => onPlaylistEnd(() => {
    const { isKhatmahActive: khatmah, loopMode: loop } = latest.current;
    if (khatmah || loop !== "NONE") return; // the Khatmah moves on by itself
    void skip();
  }), [onPlaylistEnd, skip]);

  const value = useMemo<UpNextContextType>(() => ({
    queue, source, autoplay, setAutoplay, next, playAll, playNext, addToQueue, removeAt, clear, skip,
  }), [queue, source, autoplay, setAutoplay, next, playAll, playNext, addToQueue, removeAt, clear, skip]);

  return <UpNextContext.Provider value={value}>{children}</UpNextContext.Provider>;
}
