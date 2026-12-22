"use client";

import { toast } from "sonner";
import { getReciterShortName } from "@/lib/quran-api";

/** A link that opens the recitation, e.g. /listen/18?reciter=7&verse=10. */
export function listenPath(surahId: number, reciterId: number, verse?: number) {
  return `/listen/${surahId}?reciter=${reciterId}${verse && verse > 1 ? `&verse=${verse}` : ""}`;
}

/** Opens the share sheet where there is one; otherwise copies the link. */
export async function shareLink(title: string, path: string) {
  const url = `${window.location.origin}${path}`;
  if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied");
  } catch {
    toast.message("Copy this link", { description: url });
  }
}

export function shareRecitation(surahName: string, surahId: number, reciterId: number, verse?: number) {
  const title = `${surahName}${verse && verse > 1 ? `, verse ${verse}` : ""}, recited by ${getReciterShortName(reciterId)}`;
  return shareLink(title, listenPath(surahId, reciterId, verse));
}
