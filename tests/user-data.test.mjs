import assert from "node:assert/strict";
import { test } from "node:test";
import {
  currentStreak,
  emptyUserData,
  mergeUserData,
  parseUserData,
  recordListening,
  recordVerseRead,
  toggleMark,
} from "../src/lib/user-data/model.ts";

const at = (iso) => new Date(iso);

test("reading a verse updates history, counts and today's activity", () => {
  let data = recordVerseRead(emptyUserData(), 2, "2:255", at("2026-12-18T10:00:00Z"));
  data = recordVerseRead(data, 2, "2:255", at("2026-12-18T10:05:00Z"));
  data = recordVerseRead(data, 1, "1:1", at("2026-12-18T11:00:00Z"));

  assert.equal(data.totalAyahsRead, 3);
  assert.deepEqual(data.versesRead, { "2:255": 2, "1:1": 1 });
  assert.deepEqual(data.dailyActivity, { "2026-12-18": 3 });
  assert.deepEqual(data.readingHistory.map((h) => h.surah_id), [1, 2], "most recent surah first, one entry each");
});

test("the streak counts consecutive days and survives until the end of today", () => {
  const days = { "2026-12-15": 4, "2026-12-16": 1, "2026-12-17": 9 };
  assert.equal(currentStreak(days, at("2026-12-17T20:00:00Z")), 3);
  assert.equal(currentStreak(days, at("2026-12-18T08:00:00Z")), 3, "not read yet today");
  assert.equal(currentStreak(days, at("2026-12-19T08:00:00Z")), 0, "missed a day");
  assert.equal(currentStreak({}, at("2026-12-18T08:00:00Z")), 0);
});

test("marks: one surah mark overall and one ayah mark per surah; toggling removes", () => {
  let data = toggleMark(emptyUserData(), 18, null, "surah", at("2026-12-18T10:00:00Z"));
  data = toggleMark(data, 36, null, "surah", at("2026-12-18T10:01:00Z"));
  assert.deepEqual(data.marks.filter((m) => m.type === "surah").map((m) => m.surah_id), [36]);

  data = toggleMark(data, 2, 5, "ayah", at("2026-12-18T10:02:00Z"));
  data = toggleMark(data, 2, 7, "ayah", at("2026-12-18T10:03:00Z"));
  data = toggleMark(data, 3, 1, "ayah", at("2026-12-18T10:04:00Z"));
  const ayahMarks = data.marks.filter((m) => m.type === "ayah").map((m) => `${m.surah_id}:${m.ayah_id}`).sort();
  assert.deepEqual(ayahMarks, ["2:7", "3:1"]);

  data = toggleMark(data, 2, 7, "ayah");
  assert.equal(data.marks.some((m) => m.surah_id === 2 && m.type === "ayah"), false);
});

test("importing an old account adds its totals once and keeps the latest of everything else", () => {
  const local = recordVerseRead(emptyUserData(), 1, "1:1", at("2026-12-18T10:00:00Z"));
  local.lastReadAyah = "1:1";

  const account = parseUserData({
    name: "Aisha",
    totalAyahsRead: 500,
    versesRead: { "1:1": 3, "2:1": 1 },
    dailyActivity: { "2026-11-01": 40, "2026-12-18": 2 },
    readingHistory: [{ surah_id: 1, verse_key: "1:7", last_read_at: "2026-11-01T00:00:00Z" }, { surah_id: 2, verse_key: "2:1", last_read_at: "2026-11-01T00:00:00Z" }],
    khatmah: { surah_id: 4, verse_key: "4:10", last_read_at: "2026-11-01T00:00:00Z" },
    lastReadAyah: "2:1",
    importedAccounts: ["user-1"],
  });

  const merged = mergeUserData(local, account, { addTotals: true });
  assert.equal(merged.name, "Aisha");
  assert.equal(merged.totalAyahsRead, 501);
  assert.deepEqual(merged.versesRead, { "1:1": 3, "2:1": 1 });
  assert.deepEqual(merged.dailyActivity, { "2026-11-01": 40, "2026-12-18": 2 });
  assert.equal(merged.readingHistory.find((h) => h.surah_id === 1).verse_key, "1:1", "this device read more recently");
  assert.equal(merged.lastReadAyah, "1:1");
  assert.equal(merged.khatmah.surah_id, 4);
  assert.deepEqual(merged.importedAccounts, ["user-1"]);
});

test("restoring the same backup twice changes nothing", () => {
  let data = recordVerseRead(emptyUserData(), 1, "1:1", at("2026-12-18T10:00:00Z"));
  data = toggleMark(data, 1, null, "surah", at("2026-12-18T10:00:00Z"));
  const backup = parseUserData(JSON.parse(JSON.stringify(data)));
  const once = mergeUserData(data, backup);
  const twice = mergeUserData(once, backup);
  assert.deepEqual(twice, once);
  assert.equal(twice.totalAyahsRead, 1);
});

test("malformed or hostile backup content is dropped", () => {
  const data = parseUserData({
    name: "x".repeat(500),
    totalAyahsRead: -5,
    versesRead: { "1:1": 2, "<script>": 9, "2:2": "lots" },
    dailyActivity: { "2026-12-18": 3, yesterday: 1 },
    marks: [{ surah_id: 999, type: "surah" }, { surah_id: 2, type: "ayah" }, { surah_id: 3, ayah_id: 4, type: "ayah", created_at: "2026-12-18T00:00:00Z" }],
    readingHistory: [{ surah_id: "1" }, { surah_id: 5, verse_key: "bad", last_read_at: "2026-12-18T00:00:00Z" }],
    khatmah: { surah_id: 1 },
  });
  assert.equal(data.name.length, 80);
  assert.equal(data.totalAyahsRead, 0);
  assert.deepEqual(data.versesRead, { "1:1": 2 });
  assert.deepEqual(data.dailyActivity, { "2026-12-18": 3 });
  assert.deepEqual(data.marks.map((m) => m.id), ["ayah:3:4"]);
  assert.deepEqual(data.readingHistory, [{ surah_id: 5, verse_key: null, last_read_at: "2026-12-18T00:00:00Z" }]);
  assert.equal(data.khatmah, null);
  assert.deepEqual(parseUserData("nonsense"), emptyUserData());
});

test("listening keeps one entry per surah, newest first, and survives backup round trips", () => {
  let data = emptyUserData();
  data = recordListening(data, 18, 7, "18:1", at("2026-12-01T10:00:00Z"));
  data = recordListening(data, 36, 7, "36:5", at("2026-12-01T11:00:00Z"));
  data = recordListening(data, 18, 2, "18:40", at("2026-12-01T12:00:00Z"));
  assert.deepEqual(data.listening.map((e) => [e.surah_id, e.reciter_id, e.verse_key]), [[18, 2, "18:40"], [36, 7, "36:5"]]);

  const same = recordListening(data, 18, 2, "18:40", at("2026-12-01T13:00:00Z"));
  assert.equal(same, data, "repeating the current position changes nothing");

  const restored = parseUserData(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(restored.listening, data.listening);
  assert.deepEqual(mergeUserData(data, restored).listening, data.listening);

  const older = recordListening(emptyUserData(), 36, 9, "36:80", at("2026-11-01T00:00:00Z"));
  assert.equal(mergeUserData(data, older).listening.find((e) => e.surah_id === 36).verse_key, "36:5");

  const hostile = parseUserData({ listening: [{ surah_id: 999, reciter_id: 7, verse_key: "1:1", listened_at: "2026-01-01" }, { surah_id: 2, reciter_id: "x", verse_key: "2:1", listened_at: "2026-01-01" }, "nope"] });
  assert.deepEqual(hostile.listening, []);
});

test("follow toggles and survives merges without duplicates", async () => {
  const { toggleFollow } = await import("../src/lib/user-data/model.ts");
  let data = toggleFollow(toggleFollow(emptyUserData(), 7), 3);
  assert.deepEqual(data.following, [7, 3]);
  data = toggleFollow(data, 7);
  assert.deepEqual(data.following, [3]);
  const other = toggleFollow(toggleFollow(emptyUserData(), 3), 9);
  assert.deepEqual(mergeUserData(data, other).following, [3, 9]);
  assert.deepEqual(parseUserData({ following: [3, 3, "x", -1, 9] }).following, [3, 9]);
});

test("playlists: Listen later, add once, reorder, rename, delete, round trip", async () => {
  const m = await import("../src/lib/user-data/model.ts");
  let data = m.addToPlaylist(emptyUserData(), m.LISTEN_LATER_ID, 18, 7, at("2026-12-01T00:00:00Z"));
  data = m.addToPlaylist(data, m.LISTEN_LATER_ID, 18, 7, at("2026-12-01T00:01:00Z"));
  assert.equal(data.playlists.length, 1);
  assert.equal(data.playlists[0].name, "Listen later");
  assert.equal(data.playlists[0].items.length, 1, "the same recitation is added once");

  let id;
  [data, id] = m.createPlaylist(data, "  Morning   surahs ", at("2026-12-02T00:00:00Z"));
  for (const surah of [36, 55, 67]) data = m.addToPlaylist(data, id, surah, 2, at("2026-12-02T00:00:00Z"));
  data = m.moveInPlaylist(data, id, 2, 0);
  const list = data.playlists.find((p) => p.id === id);
  assert.equal(list.name, "Morning surahs");
  assert.deepEqual(list.items.map((i) => i.surah_id), [67, 36, 55]);

  data = m.renamePlaylist(data, m.LISTEN_LATER_ID, "Nope");
  assert.equal(data.playlists[0].name, "Listen later", "Listen later can't be renamed");
  data = m.deletePlaylist(data, m.LISTEN_LATER_ID);
  assert.equal(data.playlists[0].items.length, 0, "Listen later is emptied, not deleted");

  const restored = parseUserData(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(restored.playlists, data.playlists);
  assert.deepEqual(mergeUserData(data, restored).playlists, data.playlists);

  data = m.deletePlaylist(data, id);
  assert.equal(data.playlists.length, 1);
  assert.deepEqual(parseUserData({ playlists: [{ id: "<script>", name: "x" }, { id: "ok", name: 5 }, { id: "a", name: "A", items: [{ surah_id: 200, reciter_id: 7 }] }] }).playlists.map((p) => [p.id, p.items.length]), [["a", 0]]);
});
