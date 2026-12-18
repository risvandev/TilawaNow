"use client";

import { useSyncExternalStore } from "react";
import { type UserData, emptyUserData, parseUserData } from "./model";

const STORAGE_KEY = "tilawa_user_data_v1";
const WRITE_DELAY_MS = 500;

let current: UserData | null = null;
let writeTimer: ReturnType<typeof setTimeout> | null = null;
// Only write when this tab changed something, so it never overwrites newer data.
let dirty = false;
const listeners = new Set<() => void>();
const SERVER_SNAPSHOT = emptyUserData();

function load(): UserData {
  try {
    return parseUserData(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
  } catch {
    return emptyUserData();
  }
}

function flush() {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = null;
  if (!current || !dirty) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    dirty = false;
  } catch (error) {
    console.error("Could not save your reading data on this device", error);
  }
}

let started = false;
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  current = load();
  // Save before the page goes away; mobile browsers may never fire unload.
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  // Another tab saved newer data.
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    current = load();
    listeners.forEach((listener) => listener());
  });
}

export function getUserData(): UserData {
  start();
  return current ?? SERVER_SNAPSHOT;
}

export function updateUserData(change: (data: UserData) => UserData) {
  start();
  current = change(getUserData());
  dirty = true;
  listeners.forEach((listener) => listener());
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(flush, WRITE_DELAY_MS);
}

export function replaceUserData(data: UserData) {
  updateUserData(() => data);
  flush();
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useUserData(): UserData {
  return useSyncExternalStore(subscribe, getUserData, () => SERVER_SNAPSHOT);
}

/** A JSON backup the user can keep or move to another device. */
export function exportUserData(): Blob {
  flush();
  return new Blob([JSON.stringify({ app: "TilawaNow", exportedAt: new Date().toISOString(), data: getUserData() }, null, 2)], {
    type: "application/json",
  });
}
