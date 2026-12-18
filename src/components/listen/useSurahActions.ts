"use client";

import { useCallback } from "react";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { useDownloads } from "@/contexts/DownloadsContext";
import { downloadId } from "@/lib/offline/downloads";
import { usePlaySurah, usePreferredReciter, useRecitationDurations } from "@/lib/listen";
import type { Surah } from "@/lib/quran-api";
import type { SurahCardProps } from "@/components/listen/SurahCard";

/** Everything a list of SurahCards needs, for the preferred reciter. */
export function useSurahActions() {
  const reciterId = usePreferredReciter();
  const { data: durations } = useRecitationDurations(reciterId);
  const { play, pendingSurahId } = usePlaySurah();
  const { currentSurah, isPlaying, togglePlay } = useAudioPlayer();
  const { supported, statusOf, enqueue, remove } = useDownloads();

  const onDownload = useCallback((surah: Surah) => {
    enqueue([{ surahId: surah.id, reciterId, label: surah.name_simple }]);
  }, [enqueue, reciterId]);

  const onRemoveDownload = useCallback((surah: Surah) => {
    void remove(downloadId(surah.id, reciterId));
  }, [remove, reciterId]);

  const onPlay = useCallback((surah: Surah) => { void play(surah); }, [play]);

  /** Props for one card, with the preferred reciter unless another is given. */
  const cardProps = useCallback((surah: Surah, forReciter = reciterId): Omit<SurahCardProps, "surah"> => ({
    length: forReciter === reciterId ? durations?.[surah.id] : undefined,
    download: supported ? statusOf(surah.id, forReciter) : "none",
    isCurrent: currentSurah?.id === surah.id,
    isPlaying,
    isPending: pendingSurahId === surah.id,
    onPlay,
    onTogglePlay: togglePlay,
    onDownload: supported ? onDownload : undefined,
    onRemoveDownload: supported ? onRemoveDownload : undefined,
  }), [reciterId, durations, supported, statusOf, currentSurah?.id, isPlaying, pendingSurahId, onPlay, togglePlay, onDownload, onRemoveDownload]);

  return { reciterId, durations, play, cardProps };
}
