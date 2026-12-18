"use client";

import { useEffect } from "react";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { reciterFromAudioUrl } from "@/lib/listen";
import { recordListening } from "@/lib/user-data/model";
import { updateUserData } from "@/lib/user-data/store";

/** Saves where listening reached in each surah, for "Continue listening". */
export function ListeningTracker() {
  const { currentSurah, currentVerse, isPlaying } = useAudioPlayer();
  const surahId = currentSurah?.id;
  const verseKey = currentVerse?.verse_key;
  const audioUrl = currentVerse?.audio?.url;
  const verseNumber = currentVerse?.verse_number;

  useEffect(() => {
    if (!isPlaying || !surahId || !verseKey || !verseNumber) return; // 0 is the Bismillah
    const reciterId = reciterFromAudioUrl(audioUrl);
    if (!reciterId) return;
    updateUserData((data) => recordListening(data, surahId, reciterId, verseKey));
  }, [isPlaying, surahId, verseKey, verseNumber, audioUrl]);

  return null;
}
