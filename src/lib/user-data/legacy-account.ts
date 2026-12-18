/**
 * Temporary: copies a reader's data from their old TilawaNow account
 * (Supabase) into this device. Remove this file, /import and the Supabase
 * dependency once the import period ends.
 */
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { type UserData, emptyUserData, markId } from "./model";

const PENDING_KEY = "tilawa_import_pending";
const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

/** Whether this browser still holds an old account sign-in. */
export function hasLegacySession() {
  if (typeof window === "undefined") return false;
  try {
    return Object.keys(localStorage).some((key) => /^sb-.+-auth-token$/.test(key));
  } catch {
    return false;
  }
}

export const isImportPending = () => typeof window !== "undefined" && localStorage.getItem(PENDING_KEY) === "1";

async function client(): Promise<SupabaseClient> {
  return (await import("@/lib/supabase")).supabase;
}

export async function getLegacyUser(): Promise<User | null> {
  const supabase = await client();
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

const returnUrl = () => `${window.location.origin}/import`;

export async function signInWithGoogleForImport() {
  localStorage.setItem(PENDING_KEY, "1");
  const supabase = await client();
  const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: returnUrl() } });
  if (error) throw error;
}

export async function sendImportEmailLink(email: string) {
  localStorage.setItem(PENDING_KEY, "1");
  const supabase = await client();
  // Only existing accounts can import; don't create new ones.
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: returnUrl(), shouldCreateUser: false },
  });
  if (error) throw error;
}

/** Signs out of the old account on this device only. */
export async function endLegacySession() {
  localStorage.removeItem(PENDING_KEY);
  const supabase = await client();
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  for (const key of Object.keys(sessionStorage)) if (key.startsWith("user_data_")) sessionStorage.removeItem(key);
}

async function allRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  // No table holds more than 6,236 rows per reader (one per ayah); stop well past that.
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

export interface LegacySummary {
  email: string | null;
  surahs: number;
  marks: number;
  versesRead: number;
  activeDays: number;
  totalAyahsRead: number;
  hasKhatmah: boolean;
}

/** Reads everything the old account saved, in this app's local format. */
export async function fetchLegacyData(user: User): Promise<{ data: UserData; summary: LegacySummary }> {
  const supabase = await client();
  const id = user.id;

  const [profile, history, marks, versesRead, activity, khatmah] = await Promise.all([
    supabase.from("profiles").select("full_name, total_ayahs_read, last_active_date, last_read_ayah").eq("id", id).maybeSingle(),
    allRows<{ surah_id: number; verse_key: string | null; last_read_at: string }>((from, to) =>
      supabase.from("reading_history").select("surah_id, verse_key, last_read_at").eq("user_id", id).order("surah_id").range(from, to)),
    allRows<{ surah_id: number; ayah_id: number | null; type: "ayah" | "surah"; created_at: string }>((from, to) =>
      supabase.from("marks").select("surah_id, ayah_id, type, created_at").eq("user_id", id).order("created_at").range(from, to)),
    allRows<{ verse_key: string; read_count: number }>((from, to) =>
      supabase.from("verses_read").select("verse_key, read_count").eq("user_id", id).order("verse_key").range(from, to)),
    allRows<{ date: string; ayahs_count: number }>((from, to) =>
      supabase.from("daily_activity").select("date, ayahs_count").eq("user_id", id).order("date").range(from, to)),
    supabase.from("khatmah_progress").select("surah_id, verse_key, last_read_at").eq("user_id", id).maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (khatmah.error) throw khatmah.error;

  const data = emptyUserData();
  const metadataName = user.user_metadata?.full_name;
  data.name = profile.data?.full_name || (typeof metadataName === "string" ? metadataName : null);
  data.readingHistory = history;
  data.marks = marks.map((mark) => ({ ...mark, id: markId(mark.type, mark.surah_id, mark.ayah_id) }));
  for (const row of versesRead) data.versesRead[row.verse_key] = row.read_count || 1;
  for (const row of activity) data.dailyActivity[String(row.date).slice(0, 10)] = row.ayahs_count || 0;
  data.totalAyahsRead = profile.data?.total_ayahs_read ?? 0;
  data.lastActiveDate = profile.data?.last_active_date ?? null;
  data.lastReadAyah = profile.data?.last_read_ayah ?? null;
  data.khatmah = khatmah.data ?? null;
  data.importedAccounts = [id];

  return {
    data,
    summary: {
      email: user.email ?? null,
      surahs: history.length,
      marks: marks.length,
      versesRead: versesRead.length,
      activeDays: activity.length,
      totalAyahsRead: data.totalAyahsRead,
      hasKhatmah: Boolean(khatmah.data),
    },
  };
}
