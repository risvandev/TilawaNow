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

export interface PlaylistItem {
  surah_id: number;
  reciter_id: number;
  added_at: string;
}

export interface Playlist {
  id: string;
  name: string;
  items: PlaylistItem[];
  created_at: string;
  updated_at: string;
}

/** The built-in playlist behind "Save to Listen later". */
export const LISTEN_LATER_ID = "listen-later";
export const MAX_PLAYLISTS = 100;
export const MAX_PLAYLIST_ITEMS = 500;
export const MAX_PLAYLIST_NAME = 80;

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
  /** Reciter IDs, in the order they were followed. */
  following: number[];
  playlists: Playlist[];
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
  following: [],
  playlists: [],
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

export function toggleFollow(data: UserData, reciterId: number): UserData {
  return {
    ...data,
    following: data.following.includes(reciterId)
      ? data.following.filter((id) => id !== reciterId)
      : [...data.following, reciterId],
  };
}

const cleanName = (name: string) => name.trim().replace(/\s+/g, " ").slice(0, MAX_PLAYLIST_NAME);

/** Adds a playlist and returns its id. Listen later is created on first use. */
export function createPlaylist(data: UserData, name: string, now = new Date(), id = `pl-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`): [UserData, string] {
  const at = now.toISOString();
  const playlist: Playlist = { id, name: cleanName(name) || "Untitled playlist", items: [], created_at: at, updated_at: at };
  return [{ ...data, playlists: [...data.playlists, playlist].slice(-MAX_PLAYLISTS) }, id];
}

function ensureListenLater(data: UserData, now: Date): UserData {
  if (data.playlists.some((p) => p.id === LISTEN_LATER_ID)) return data;
  return createPlaylist(data, "Listen later", now, LISTEN_LATER_ID)[0];
}

function updatePlaylist(data: UserData, id: string, change: (playlist: Playlist) => Playlist, now: Date): UserData {
  return {
    ...data,
    playlists: data.playlists.map((p) => (p.id === id ? { ...change(p), updated_at: now.toISOString() } : p)),
  };
}

export const playlistHas = (playlist: Playlist | undefined, surahId: number, reciterId: number) =>
  !!playlist?.items.some((item) => item.surah_id === surahId && item.reciter_id === reciterId);

/** Adds the recitation once; adding it again does nothing. */
export function addToPlaylist(data: UserData, id: string, surahId: number, reciterId: number, now = new Date()): UserData {
  const withList = id === LISTEN_LATER_ID ? ensureListenLater(data, now) : data;
  const playlist = withList.playlists.find((p) => p.id === id);
  if (!playlist || playlistHas(playlist, surahId, reciterId) || playlist.items.length >= MAX_PLAYLIST_ITEMS) return withList;
  return updatePlaylist(withList, id, (p) => ({
    ...p,
    items: [...p.items, { surah_id: surahId, reciter_id: reciterId, added_at: now.toISOString() }],
  }), now);
}

export function removeFromPlaylist(data: UserData, id: string, surahId: number, reciterId: number, now = new Date()): UserData {
  return updatePlaylist(data, id, (p) => ({
    ...p,
    items: p.items.filter((item) => !(item.surah_id === surahId && item.reciter_id === reciterId)),
  }), now);
}

export function moveInPlaylist(data: UserData, id: string, from: number, to: number, now = new Date()): UserData {
  return updatePlaylist(data, id, (p) => {
    if (from < 0 || from >= p.items.length || to < 0 || to >= p.items.length) return p;
    const items = [...p.items];
    const [item] = items.splice(from, 1);
    items.splice(to, 0, item);
    return { ...p, items };
  }, now);
}

export function renamePlaylist(data: UserData, id: string, name: string, now = new Date()): UserData {
  if (id === LISTEN_LATER_ID || !cleanName(name)) return data;
  return updatePlaylist(data, id, (p) => ({ ...p, name: cleanName(name) }), now);
}

/** Listen later can be emptied but not deleted. */
export function deletePlaylist(data: UserData, id: string, now = new Date()): UserData {
  if (id === LISTEN_LATER_ID) return updatePlaylist(data, id, (p) => ({ ...p, items: [] }), now);
  return { ...data, playlists: data.playlists.filter((p) => p.id !== id) };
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

  const playlists = new Map<string, Playlist>();
  for (const playlist of [...incoming.playlists, ...local.playlists]) {
    const current = playlists.get(playlist.id);
    if (!current || playlist.updated_at >= current.updated_at) playlists.set(playlist.id, playlist);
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
    following: [...new Set([...local.following, ...incoming.following])],
    playlists: [...playlists.values()].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-MAX_PLAYLISTS),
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
  const isReciter = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 1000;
  if (Array.isArray(input.following)) {
    data.following = [...new Set(input.following.filter(isReciter))].slice(0, 100);
  }
  if (Array.isArray(input.playlists)) {
    const ids = new Set<string>();
    data.playlists = input.playlists.flatMap((p) => {
      const playlist = p as Record<string, unknown>;
      const id = playlist?.id;
      if (typeof id !== "string" || !/^[\w-]{1,64}$/.test(id) || ids.has(id) || typeof playlist.name !== "string") return [];
      ids.add(id);
      const created = isTime(playlist.created_at) ? playlist.created_at : new Date(0).toISOString();
      const seen = new Set<string>();
      const items = (Array.isArray(playlist.items) ? playlist.items : []).flatMap((i) => {
        const item = i as Record<string, unknown>;
        const key = `${item?.surah_id}:${item?.reciter_id}`;
        if (!isSurah(item?.surah_id) || !isReciter(item.reciter_id) || seen.has(key)) return [];
        seen.add(key);
        return [{ surah_id: item.surah_id, reciter_id: item.reciter_id, added_at: isTime(item.added_at) ? item.added_at : created }];
      }).slice(0, MAX_PLAYLIST_ITEMS);
      return [{
        id,
        name: cleanName(playlist.name) || "Untitled playlist",
        items,
        created_at: created,
        updated_at: isTime(playlist.updated_at) ? playlist.updated_at : created,
      }];
    }).slice(0, MAX_PLAYLISTS);
  }
  if (Array.isArray(input.importedAccounts)) {
    data.importedAccounts = input.importedAccounts.filter((id): id is string => typeof id === "string").slice(0, 20);
  }
  return data;
}
