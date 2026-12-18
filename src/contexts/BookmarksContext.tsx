"use client";

import React, { createContext, useCallback, useContext, useMemo } from "react";
import {
  type Mark,
  type ReadingHistoryEntry,
  currentStreak,
  dayKey,
  recordVerseRead,
  toggleMark as toggleMarkIn,
  markId,
} from "@/lib/user-data/model";
import { updateUserData, useUserData } from "@/lib/user-data/store";

interface UserStats {
  totalAyahsRead: number;
  uniqueAyahsRead: number;
  currentStreak: number;
  lastActiveDate: string | null;
  totalActiveDays: number;
}

interface BookmarksContextType {
  readingHistory: ReadingHistoryEntry[];
  marks: Mark[];
  userStats: UserStats;
  /** The last 14 days, oldest first. */
  dailyActivity: { date: string; count: number }[];
  isLoading: boolean;
  updateReadingHistory: (surahId: number, verseKey: string) => Promise<void>;
  toggleMark: (surahId: number, ayahId: number | null, type: "ayah" | "surah") => Promise<void>;
  isMarked: (surahId: number, ayahId: number | null, type: "ayah" | "surah") => boolean;
}

const BookmarksContext = createContext<BookmarksContextType | undefined>(undefined);

const DAY_MS = 24 * 60 * 60 * 1000;

/** Reading history, marks and stats, saved on this device. */
export const BookmarksProvider = ({ children }: { children: React.ReactNode }) => {
  const data = useUserData();

  const userStats = useMemo<UserStats>(() => ({
    totalAyahsRead: data.totalAyahsRead,
    uniqueAyahsRead: Object.keys(data.versesRead).length,
    currentStreak: currentStreak(data.dailyActivity),
    lastActiveDate: data.lastActiveDate,
    totalActiveDays: Object.keys(data.dailyActivity).length,
  }), [data.totalAyahsRead, data.versesRead, data.dailyActivity, data.lastActiveDate]);

  const dailyActivity = useMemo(() => {
    const now = Date.now();
    return Array.from({ length: 14 }, (_, i) => dayKey(new Date(now - (13 - i) * DAY_MS)))
      .filter((date) => data.dailyActivity[date])
      .map((date) => ({ date, count: data.dailyActivity[date] }));
  }, [data.dailyActivity]);

  const updateReadingHistory = useCallback(async (surahId: number, verseKey: string) => {
    updateUserData((current) => recordVerseRead(current, surahId, verseKey));
  }, []);

  const toggleMark = useCallback(async (surahId: number, ayahId: number | null, type: "ayah" | "surah") => {
    updateUserData((current) => toggleMarkIn(current, surahId, ayahId, type));
  }, []);

  const markIds = useMemo(() => new Set(data.marks.map((mark) => mark.id)), [data.marks]);
  const isMarked = useCallback(
    (surahId: number, ayahId: number | null, type: "ayah" | "surah") => markIds.has(markId(type, surahId, ayahId)),
    [markIds],
  );

  const value = useMemo<BookmarksContextType>(() => ({
    readingHistory: data.readingHistory,
    marks: data.marks,
    userStats,
    dailyActivity,
    isLoading: false,
    updateReadingHistory,
    toggleMark,
    isMarked,
  }), [data.readingHistory, data.marks, userStats, dailyActivity, updateReadingHistory, toggleMark, isMarked]);

  return <BookmarksContext.Provider value={value}>{children}</BookmarksContext.Provider>;
};

export const useBookmarks = () => {
  const context = useContext(BookmarksContext);
  if (context === undefined) {
    throw new Error("useBookmarks must be used within a BookmarksProvider");
  }
  return context;
};
