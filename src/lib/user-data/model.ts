/**
 * The reader's personal data, kept only on this device: reading history,
 * marks, stats, Khatmah progress and display name. These are pure functions
 * so they can be tested; src/lib/user-data/store.ts persists the result.
 */

export interface ReadingHistoryEntry {
  surah_id: number;
  verse_key: string | null;
  last_read_at: string;
}

export type MarkType = "ayah" | "surah";

export interface Mark {
  id: string;
  surah_id: number;
  ayah_id: number | null;
  type: MarkType;
  created_at: string;
}

export interface KhatmahProgress {
  surah_id: number;
  verse_key: string;
  last_read_at: string;
}

/** A surah listened to, and where playback reached. One entry per surah. */
export interface ListeningEntry {
  surah_id: number;
  reciter_id: number;
  verse_key: string;
  listened_at: string;
}

export const MAX_LISTENING_ENTRIES = 50;

export interface UserData {
  version: 1;
  name: string | null;
  readingHistory: ReadingHistoryEntry[];
  marks: Mark[];
  /** verse key → times read */
  versesRead: Record<string, number>;
  /** UTC date (YYYY-MM-DD) → ayahs read that day */
  dailyActivity: Record<string, number>;
  totalAyahsRead: number;
  lastActiveDate: string | null;
  khatmah: KhatmahProgress | null;
  lastReadAyah: string | null;
  /** Newest first. */
  listening: ListeningEntry[];
  /** Old accounts already copied to this device, so they aren't counted twice. */
  importedAccounts: string[];
}

export const emptyUserData = (): UserData => ({
  version: 1,
  name: null,
  readingHistory: [],
  marks: [],
  versesRead: {},
  dailyActivity: {},
  totalAyahsRead: 0,
  lastActiveDate: null,
  khatmah: null,
  lastReadAyah: null,
  listening: [],
  importedAccounts: [],
});

// Dates are UTC days, matching what the old accounts stored.
export const dayKey = (date: Date) => date.toISOString().slice(0, 10);

const DAY_MS = 24 * 60 * 60 * 1000;

/** Consecutive active days ending today, or yesterday if today has no reading yet. */
export function currentStreak(dailyActivity: Record<string, number>, now = new Date()) {
  let cursor = now.getTime();
  if (!dailyActivity[dayKey(now)]) cursor -= DAY_MS;
  let streak = 0;
  while (dailyActivity[dayKey(new Date(cursor))] > 0) {
    streak++;
    cursor -= DAY_MS;
  }
  return streak;
}

export function recordVerseRead(data: UserData, surahId: number, verseKey: string, now = new Date()): UserData {
  const today = dayKey(now);
  const at = now.toISOString();
  return {
    ...data,
    readingHistory: [
      { surah_id: surahId, verse_key: verseKey, last_read_at: at },
      ...data.readingHistory.filter((entry) => entry.surah_id !== surahId),
    ],
    versesRead: { ...data.versesRead, [verseKey]: (data.versesRead[verseKey] ?? 0) + 1 },
    dailyActivity: { ...data.dailyActivity, [today]: (data.dailyActivity[today] ?? 0) + 1 },
    totalAyahsRead: data.totalAyahsRead + 1,
    lastActiveDate: at,
  };
}

export function recordListening(data: UserData, surahId: number, reciterId: number, verseKey: string, now = new Date()): UserData {
  const current = data.listening[0];
  if (current && current.surah_id === surahId && current.reciter_id === reciterId && current.verse_key === verseKey) return data;
  return {
    ...data,
    listening: [
      { surah_id: surahId, reciter_id: reciterId, verse_key: verseKey, listened_at: now.toISOString() },
      ...data.listening.filter((entry) => entry.surah_id !== surahId),
    ].slice(0, MAX_LISTENING_ENTRIES),
  };
}

export function removeListening(data: UserData, surahId: number): UserData {
  return { ...data, listening: data.listening.filter((entry) => entry.surah_id !== surahId) };
}

export const markId = (type: MarkType, surahId: number, ayahId: number | null) => `${type}:${surahId}:${ayahId ?? ""}`;

/** Keeps one surah mark overall and one ayah mark per surah, newest first. */
function normalizeMarks(marks: Mark[]): Mark[] {
  const sorted = [...marks].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const seen = new Set<string>();
  return sorted.filter((mark) => {
    const slot = mark.type === "surah" ? "surah" : `ayah:${mark.surah_id}`;
    if (seen.has(slot)) return false;
    seen.add(slot);
    return true;
  });
}

export function toggleMark(data: UserData, surahId: number, ayahId: number | null, type: MarkType, now = new Date()): UserData {
  const id = markId(type, surahId, ayahId);
  if (data.marks.some((mark) => mark.id === id)) {
    return { ...data, marks: data.marks.filter((mark) => mark.id !== id) };
  }
  const mark: Mark = { id, surah_id: surahId, ayah_id: ayahId, type, created_at: now.toISOString() };
  return { ...data, marks: normalizeMarks([mark, ...data.marks]) };
}

const later = (a: string | null, b: string | null) => (!a ? b : !b ? a : a > b ? a : b);

/**
 * Combines two sets of data. Per-verse and per-day counts take the larger
 * value, so merging a backup of this device twice changes nothing. Set
 * addTotals when `incoming` covers a different period (an old account).
 */
export function mergeUserData(local: UserData, incoming: UserData, { addTotals = false } = {}): UserData {
  const history = new Map<number, ReadingHistoryEntry>();
  for (const entry of [...incoming.readingHistory, ...local.readingHistory]) {
    const current = history.get(entry.surah_id);
    if (!current || entry.last_read_at > current.last_read_at) history.set(entry.surah_id, entry);
  }

  const maxMerge = (a: Record<string, number>, b: Record<string, number>) => {
    const out = { ...a };
    for (const [key, value] of Object.entries(b)) out[key] = Math.max(out[key] ?? 0, value);
    return out;
  };

  const listening = new Map<number, ListeningEntry>();
  for (const entry of [...incoming.listening, ...local.listening]) {
    const current = listening.get(entry.surah_id);
    if (!current || entry.listened_at > current.listened_at) listening.set(entry.surah_id, entry);
  }

  const khatmah = !local.khatmah ? incoming.khatmah
    : !incoming.khatmah ? local.khatmah
    : incoming.khatmah.last_read_at > local.khatmah.last_read_at ? incoming.khatmah : local.khatmah;

  return {
    version: 1,
    name: local.name ?? incoming.name,
    readingHistory: [...history.values()].sort((a, b) => b.last_read_at.localeCompare(a.last_read_at)),
    marks: normalizeMarks([...local.marks, ...incoming.marks]),
    versesRead: maxMerge(local.versesRead, incoming.versesRead),
    dailyActivity: maxMerge(local.dailyActivity, incoming.dailyActivity),
    totalAyahsRead: addTotals
      ? local.totalAyahsRead + incoming.totalAyahsRead
      : Math.max(local.totalAyahsRead, incoming.totalAyahsRead),
    lastActiveDate: later(local.lastActiveDate, incoming.lastActiveDate),
    khatmah,
    // What was read on this device is more recent than an old account.
    lastReadAyah: local.lastReadAyah ?? incoming.lastReadAyah,
    listening: [...listening.values()]
      .sort((a, b) => b.listened_at.localeCompare(a.listened_at))
      .slice(0, MAX_LISTENING_ENTRIES),
    importedAccounts: [...new Set([...local.importedAccounts, ...incoming.importedAccounts])],
  };
}

const isVerseKey = (value: unknown): value is string => typeof value === "string" && /^\d{1,3}:\d{1,3}$/.test(value);
const isDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isTime = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));
const isSurah = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 114;
const count = (value: unknown) => (Number.isFinite(value) && (value as number) > 0 ? Math.floor(value as number) : 0);

/** Reads stored or user-supplied data, dropping anything malformed. */
export function parseUserData(raw: unknown): UserData {
  const data = emptyUserData();
  if (!raw || typeof raw !== "object") return data;
  const input = raw as Record<string, unknown>;

  if (typeof input.name === "string" && input.name.trim()) data.name = input.name.trim().slice(0, 80);

  if (Array.isArray(input.readingHistory)) {
    data.readingHistory = input.readingHistory.flatMap((e) => {
      const entry = e as Record<string, unknown>;
      return isSurah(entry?.surah_id) && isTime(entry.last_read_at)
        ? [{ surah_id: entry.surah_id, verse_key: isVerseKey(entry.verse_key) ? entry.verse_key : null, last_read_at: entry.last_read_at }]
        : [];
    });
  }

  if (Array.isArray(input.marks)) {
    data.marks = normalizeMarks(input.marks.flatMap((m) => {
      const mark = m as Record<string, unknown>;
      if (!isSurah(mark?.surah_id) || (mark.type !== "ayah" && mark.type !== "surah")) return [];
      const ayahId = Number.isInteger(mark.ayah_id) ? (mark.ayah_id as number) : null;
      if (mark.type === "ayah" && ayahId === null) return [];
      return [{
        id: markId(mark.type, mark.surah_id, ayahId),
        surah_id: mark.surah_id,
        ayah_id: ayahId,
        type: mark.type,
        created_at: isTime(mark.created_at) ? mark.created_at : new Date(0).toISOString(),
      }];
    }));
  }

  if (input.versesRead && typeof input.versesRead === "object") {
    for (const [key, value] of Object.entries(input.versesRead)) if (isVerseKey(key) && count(value)) data.versesRead[key] = count(value);
  }
  if (input.dailyActivity && typeof input.dailyActivity === "object") {
    for (const [key, value] of Object.entries(input.dailyActivity)) if (isDay(key) && count(value)) data.dailyActivity[key] = count(value);
  }

  data.totalAyahsRead = count(input.totalAyahsRead);
  data.lastActiveDate = isTime(input.lastActiveDate) ? input.lastActiveDate : null;

  const khatmah = input.khatmah as Record<string, unknown> | null;
  if (khatmah && isSurah(khatmah.surah_id) && isVerseKey(khatmah.verse_key) && isTime(khatmah.last_read_at)) {
    data.khatmah = { surah_id: khatmah.surah_id, verse_key: khatmah.verse_key, last_read_at: khatmah.last_read_at };
  }
  data.lastReadAyah = isVerseKey(input.lastReadAyah) ? input.lastReadAyah : null;
  if (Array.isArray(input.listening)) {
    const seen = new Set<number>();
    data.listening = input.listening.flatMap((e) => {
      const entry = e as Record<string, unknown>;
      const reciterId = entry?.reciter_id;
      if (!isSurah(entry?.surah_id) || !Number.isInteger(reciterId) || (reciterId as number) < 1
        || !isVerseKey(entry.verse_key) || !isTime(entry.listened_at) || seen.has(entry.surah_id)) return [];
      seen.add(entry.surah_id);
      return [{ surah_id: entry.surah_id, reciter_id: reciterId as number, verse_key: entry.verse_key, listened_at: entry.listened_at }];
    }).slice(0, MAX_LISTENING_ENTRIES);
  }
  if (Array.isArray(input.importedAccounts)) {
    data.importedAccounts = input.importedAccounts.filter((id): id is string => typeof id === "string").slice(0, 20);
  }
  return data;
}
