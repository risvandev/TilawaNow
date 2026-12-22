import { useSyncExternalStore } from "react";

/**
 * Which surah the Watch view is showing, if any. The mini player hides while
 * the surah it plays is being watched, as a video site does on the video's page.
 */
let watching: number | null = null;
const listeners = new Set<() => void>();

export function setWatchingSurah(surahId: number | null) {
  if (watching === surahId) return;
  watching = surahId;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export function useWatchingSurah() {
  return useSyncExternalStore(subscribe, () => watching, () => null);
}

/** The Watch view of a surah. */
export const watchPath = (surahId: number) => `/read/${surahId}?mode=watch`;
