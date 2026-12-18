/**
 * Offline downloads: saves a surah's text, translation, recitation audio and
 * Mushaf page fonts into Cache Storage. The service worker (public/sw.js)
 * answers the reader's requests from this cache when the network is gone, so
 * the reader and player need no offline-specific code.
 */
import {
  AVAILABLE_RECITERS,
  BASE_URL,
  CHAPTERS_URL,
  type Surah,
  chapterVerseAudiosUrl,
  resolveVerseAudioUrl,
  versesByChapterUrl,
} from "@/lib/quran-api";

// Keep in sync with OFFLINE_CACHE in public/sw.js.
export const OFFLINE_CACHE = "tilawanow-offline-v1";
const RECORDS_KEY = "tilawa_offline_downloads_v1";
export const DOWNLOADS_CHANGED_EVENT = "tilawa:downloads-changed";

// The reader requests all verses in one page and the first five audios first.
const READER_PER_PAGE = 300;
const PRIORITY_AUDIO_PER_PAGE = 5;
const AUDIO_CONCURRENCY = 6;
const MUSHAF_FONT_URL = (page: number) =>
  `https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p${page}.woff2`;

export interface ReaderSettings {
  translationId: number;
  script: string;
  wbwLanguage: string;
}

export interface DownloadRecord {
  id: string;
  surahId: number;
  surahName: string;
  surahNameArabic: string;
  versesCount: number;
  reciterId: number;
  reciterName: string;
  translationId: number;
  script: string;
  wbwLanguage: string;
  mushafPages: number[];
  bytes: number;
  downloadedAt: number;
}

export interface DownloadProgress {
  done: number;
  total: number;
  bytes: number;
}

export const downloadId = (surahId: number, reciterId: number) => `${surahId}:${reciterId}`;

export const isOfflineSupported = () =>
  typeof window !== "undefined" && "caches" in window && "serviceWorker" in navigator;

export const getReaderSettings = (): ReaderSettings => ({
  translationId: parseInt(localStorage.getItem("quranTranslation") || "20", 10),
  script: localStorage.getItem("quranScript") || "text_uthmani",
  wbwLanguage: localStorage.getItem("wbwLanguage") || "en",
});

export const getReciterName = (reciterId: number) =>
  AVAILABLE_RECITERS.find((r) => r.id === reciterId)?.name.replace(" (Default)", "") ?? `Reciter ${reciterId}`;

export function readRecords(): DownloadRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(RECORDS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRecords(records: DownloadRecord[]) {
  localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  window.dispatchEvent(new Event(DOWNLOADS_CHANGED_EVENT));
}

// Mirrors AudioPlayerContext: the Bismillah is 001001.mp3 in the reciter's folder.
const bismillahUrlFor = (verseAudioUrl: string) => {
  const parts = verseAudioUrl.split("/");
  parts[parts.length - 1] = "001001.mp3";
  return parts.join("/");
};

const versesUrlFor = (r: Pick<DownloadRecord, "surahId" | "translationId" | "script" | "wbwLanguage">) =>
  versesByChapterUrl(r.surahId, r.translationId, 1, READER_PER_PAGE, r.script, r.wbwLanguage);

async function fetchOk(url: string, signal: AbortSignal, attempts = 2): Promise<Response> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const response = await fetch(url, { signal, cache: "no-store" });
      if (response.ok) return response;
      lastError = new Error(`${response.status} for ${url}`);
    } catch (error) {
      if (signal.aborted) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

/** Stores a response and returns its size in bytes. */
async function store(cache: Cache, url: string, response: Response): Promise<number> {
  const blob = await response.blob();
  const headers = new Headers(response.headers);
  headers.set("Content-Length", String(blob.size));
  await cache.put(url, new Response(blob, { status: 200, headers }));
  return blob.size;
}

async function cacheJson<T>(cache: Cache, url: string, signal: AbortSignal): Promise<{ data: T; bytes: number }> {
  const response = await fetchOk(url, signal);
  const data = (await response.clone().json()) as T;
  const bytes = await store(cache, url, response);
  return { data, bytes };
}

async function runPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await worker(item);
    }
  });
  await Promise.all(runners);
}

/** Caches the app pages and their scripts so the reader can start offline. */
async function cacheAppShell(cache: Cache, paths: string[], signal: AbortSignal) {
  const assets = new Set<string>();
  for (const path of paths) {
    try {
      const response = await fetchOk(path, signal, 1);
      const html = await response.clone().text();
      await cache.put(path, response);
      for (const match of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) assets.add(match[0]);
    } catch (error) {
      if (signal.aborted) throw error;
    }
  }
  await runPool([...assets], AUDIO_CONCURRENCY, async (asset) => {
    if (await cache.match(asset)) return;
    try {
      await cache.put(asset, await fetchOk(asset, signal, 1));
    } catch (error) {
      if (signal.aborted) throw error;
    }
  });
}

/** Asks the browser not to clear downloads when it runs low on space. */
export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export async function getStorageEstimate() {
  try {
    const estimate = await navigator.storage?.estimate?.();
    return { usage: estimate?.usage ?? 0, quota: estimate?.quota ?? 0 };
  } catch {
    return { usage: 0, quota: 0 };
  }
}

/** Sizes of each surah's full recitation for a reciter, in bytes. */
export async function fetchRecitationSizes(reciterId: number): Promise<Map<number, number>> {
  const sizes = new Map<number, number>();
  try {
    const response = await fetch(`${BASE_URL}/chapter_recitations/${reciterId}`);
    if (!response.ok) return sizes;
    const data = await response.json();
    for (const file of data.audio_files ?? []) sizes.set(file.chapter_id, file.file_size);
  } catch {
    // Sizes are only an estimate shown to the user.
  }
  return sizes;
}

export async function downloadSurah(
  surahId: number,
  reciterId: number,
  onProgress: (progress: DownloadProgress) => void,
  signal: AbortSignal,
): Promise<DownloadRecord> {
  const settings = getReaderSettings();
  const cache = await caches.open(OFFLINE_CACHE);
  const stored: string[] = [];
  let bytes = 0;

  const put = async (url: string) => {
    const response = await fetchOk(url, signal);
    bytes += await store(cache, url, response);
    stored.push(url);
  };

  try {
    const chapters = await cacheJson<{ chapters: Surah[] }>(cache, CHAPTERS_URL, signal);
    const surah = chapters.data.chapters.find((chapter) => chapter.id === surahId);
    if (!surah) throw new Error("Surah not found");

    const versesUrl = versesUrlFor({ surahId, ...settings });
    const verses = await cacheJson<{ verses: { words?: { v2_page?: number; page_number?: number }[]; page_number: number }[] }>(cache, versesUrl, signal);
    stored.push(versesUrl);
    bytes += verses.bytes;

    const audiosUrl = chapterVerseAudiosUrl(surahId, reciterId, READER_PER_PAGE);
    const audios = await cacheJson<{ verses: { audio?: { url: string } }[] }>(cache, audiosUrl, signal);
    stored.push(audiosUrl);
    bytes += audios.bytes;
    await put(chapterVerseAudiosUrl(surahId, reciterId, PRIORITY_AUDIO_PER_PAGE));

    const audioUrls = audios.data.verses
      .map((verse) => verse.audio?.url)
      .filter((url): url is string => Boolean(url))
      .map(resolveVerseAudioUrl);
    // The player opens most surahs with the reciter's Bismillah (Al-Fatiha 1:1).
    if (surah.bismillah_pre && surahId !== 1 && surahId !== 9 && audioUrls[0]) {
      const bismillah = bismillahUrlFor(audioUrls[0]);
      if (!(await cache.match(bismillah))) audioUrls.unshift(bismillah);
    }

    const mushafPages = [...new Set(verses.data.verses.flatMap((verse) =>
      (verse.words ?? []).map((word) => word.v2_page || word.page_number || verse.page_number),
    ))].sort((a, b) => a - b);

    const total = audioUrls.length + mushafPages.length;
    let done = 0;
    onProgress({ done, total, bytes });

    await runPool(audioUrls, AUDIO_CONCURRENCY, async (url) => {
      await put(url);
      onProgress({ done: ++done, total, bytes });
    });
    await runPool(mushafPages, AUDIO_CONCURRENCY, async (page) => {
      const url = MUSHAF_FONT_URL(page);
      if (!(await cache.match(url))) await put(url);
      onProgress({ done: ++done, total, bytes });
    });

    await cacheAppShell(cache, ["/", "/read", `/read/${surahId}`, "/downloads", "/library"], signal);

    const record: DownloadRecord = {
      id: downloadId(surahId, reciterId),
      surahId,
      surahName: surah.name_simple,
      surahNameArabic: surah.name_arabic,
      versesCount: surah.verses_count,
      reciterId,
      reciterName: getReciterName(reciterId),
      ...settings,
      mushafPages,
      bytes,
      downloadedAt: Date.now(),
    };
    writeRecords([...readRecords().filter((r) => r.id !== record.id), record]);
    return record;
  } catch (error) {
    // Don't leave a half-saved surah taking up space.
    const keep = new Set(readRecords().flatMap((r) => [versesUrlFor(r)]));
    await Promise.all(stored.filter((url) => !keep.has(url)).map((url) => cache.delete(url)));
    throw error;
  }
}

export async function deleteDownload(id: string) {
  const records = readRecords();
  const record = records.find((r) => r.id === id);
  if (!record) return;
  const remaining = records.filter((r) => r.id !== id);
  const cache = await caches.open(OFFLINE_CACHE);

  const audiosUrl = chapterVerseAudiosUrl(record.surahId, record.reciterId, READER_PER_PAGE);
  const cachedAudios = await cache.match(audiosUrl);
  if (cachedAudios) {
    const data = await cachedAudios.json().catch(() => ({ verses: [] }));
    const urls: string[] = (data.verses ?? [])
      .map((verse: { audio?: { url: string } }) => verse.audio?.url)
      .filter(Boolean)
      .map(resolveVerseAudioUrl);
    // The Bismillah file is shared by every saved surah of this reciter.
    const bismillah = urls[0] ? bismillahUrlFor(urls[0]) : null;
    const reciterStillUsed = remaining.some((r) => r.reciterId === record.reciterId);
    if (bismillah && !reciterStillUsed && !urls.includes(bismillah)) urls.push(bismillah);
    await Promise.all(urls
      .filter((url) => !(reciterStillUsed && url === bismillah))
      .map((url) => cache.delete(url)));
  }
  await cache.delete(audiosUrl);
  await cache.delete(chapterVerseAudiosUrl(record.surahId, record.reciterId, PRIORITY_AUDIO_PER_PAGE));

  // Text and fonts can be shared with another reciter's download of the same pages.
  const versesUrl = versesUrlFor(record);
  if (!remaining.some((r) => versesUrlFor(r) === versesUrl)) await cache.delete(versesUrl);
  const pagesInUse = new Set(remaining.flatMap((r) => r.mushafPages));
  await Promise.all(record.mushafPages.filter((page) => !pagesInUse.has(page)).map((page) => cache.delete(MUSHAF_FONT_URL(page))));
  if (!remaining.some((r) => r.surahId === record.surahId)) await cache.delete(`/read/${record.surahId}`);

  if (remaining.length === 0) await caches.delete(OFFLINE_CACHE);
  writeRecords(remaining);
}

export async function deleteAllDownloads() {
  await caches.delete(OFFLINE_CACHE);
  writeRecords([]);
}
