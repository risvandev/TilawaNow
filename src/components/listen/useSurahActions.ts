"use client";

import { useCallback } from "react";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { useDownloads } from "@/contexts/DownloadsContext";
import { useUpNext } from "@/contexts/UpNextContext";
import { downloadId } from "@/lib/offline/downloads";
import { reciterFromAudioUrl, usePlaySurah, usePreferredReciter, useRecitationDurations } from "@/lib/listen";
import { shareRecitation } from "@/lib/share";
import type { Surah } from "@/lib/quran-api";
import type { SurahCardProps } from "@/components/listen/SurahCard";
import { openSaveDialog } from "@/components/listen/SaveToPlaylistDialog";

/**
 * Everything a list of SurahCards needs. Cards use `reciterId` (a channel's
 * reciter) or, by default, the reciter chosen in the picker.
 */
export function useSurahActions(channelReciterId?: number) {
  const preferred = usePreferredReciter();
  const reciterId = channelReciterId ?? preferred;
  const { data: durations } = useRecitationDurations(reciterId);
  const { play, pendingSurahId } = usePlaySurah();
  const { currentSurah, currentVerse, isPlaying, togglePlay } = useAudioPlayer();
  const { supported, statusOf, enqueue, remove } = useDownloads();
  const { playNext, addToQueue } = useUpNext();
  const playingReciter = reciterFromAudioUrl(currentVerse?.audio?.url);

  const onPlay = useCallback((surah: Surah, forReciter: number) => { void play(surah, undefined, forReciter); }, [play]);
  const onPlayNext = useCallback((surah: Surah, forReciter: number) => playNext({ surahId: surah.id, reciterId: forReciter }), [playNext]);
  const onAddToQueue = useCallback((surah: Surah, forReciter: number) => addToQueue({ surahId: surah.id, reciterId: forReciter }), [addToQueue]);
  const onSave = useCallback((surah: Surah, forReciter: number) => openSaveDialog({ surahId: surah.id, reciterId: forReciter, surahName: surah.name_simple }), []);
  const onShare = useCallback((surah: Surah, forReciter: number) => { void shareRecitation(surah.name_simple, surah.id, forReciter); }, []);
  const onDownload = useCallback((surah: Surah, forReciter: number) => {
    enqueue([{ surahId: surah.id, reciterId: forReciter, label: surah.name_simple }]);
  }, [enqueue]);
  const onRemoveDownload = useCallback((surah: Surah, forReciter: number) => {
    void remove(downloadId(surah.id, forReciter));
  }, [remove]);

  /** Props for one card, with this list's reciter unless another is given. */
  const cardProps = useCallback((surah: Surah, forReciter = reciterId): Omit<SurahCardProps, "surah"> => ({
    reciterId: forReciter,
    length: forReciter === reciterId ? durations?.[surah.id] : undefined,
    download: supported ? statusOf(surah.id, forReciter) : "none",
    // The same surah by another reciter is a different recitation.
    isCurrent: currentSurah?.id === surah.id && (playingReciter === null || playingReciter === forReciter),
    isPlaying,
    isPending: pendingSurahId === surah.id,
    onPlay,
    onTogglePlay: togglePlay,
    onPlayNext,
    onAddToQueue,
    onSave,
    onShare,
    onDownload: supported ? onDownload : undefined,
    onRemoveDownload: supported ? onRemoveDownload : undefined,
  }), [reciterId, durations, supported, statusOf, currentSurah?.id, playingReciter, isPlaying, pendingSurahId, onPlay, togglePlay, onPlayNext, onAddToQueue, onSave, onShare, onDownload, onRemoveDownload]);

  return { reciterId, durations, play, cardProps };
}
