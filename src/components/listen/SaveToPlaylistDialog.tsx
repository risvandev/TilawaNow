"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Clock, ListMusic, Plus } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getReciterShortName } from "@/lib/quran-api";
import {
  LISTEN_LATER_ID,
  MAX_PLAYLIST_NAME,
  addToPlaylist,
  createPlaylist,
  playlistHas,
  removeFromPlaylist,
} from "@/lib/user-data/model";
import { updateUserData, useUserData } from "@/lib/user-data/store";
import { cn } from "@/lib/utils";

interface SaveTarget { surahId: number; reciterId: number; surahName: string }

const OPEN_EVENT = "tilawa:save-to-playlist";

/** Opens the dialog from anywhere (cards, the player, channel pages). */
export function openSaveDialog(target: SaveTarget) {
  window.dispatchEvent(new CustomEvent<SaveTarget>(OPEN_EVENT, { detail: target }));
}

export function SaveToPlaylistDialog() {
  const { playlists } = useUserData();
  const [target, setTarget] = useState<SaveTarget | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    const open = (event: Event) => {
      setTarget((event as CustomEvent<SaveTarget>).detail);
      setCreating(false);
      setName("");
    };
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  if (!target) return null;
  const { surahId, reciterId, surahName } = target;

  const later = playlists.find((p) => p.id === LISTEN_LATER_ID);
  const rows = [
    { id: LISTEN_LATER_ID, name: "Listen later", icon: Clock, saved: playlistHas(later, surahId, reciterId) },
    ...playlists
      .filter((p) => p.id !== LISTEN_LATER_ID)
      .map((p) => ({ id: p.id, name: p.name, icon: ListMusic, saved: playlistHas(p, surahId, reciterId) })),
  ];

  const toggle = (id: string, listName: string, saved: boolean) => {
    updateUserData((data) => (saved ? removeFromPlaylist(data, id, surahId, reciterId) : addToPlaylist(data, id, surahId, reciterId)));
    toast.success(saved ? `Removed from ${listName}` : `Saved to ${listName}`);
  };

  const create = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    updateUserData((data) => {
      const [withList, id] = createPlaylist(data, name);
      return addToPlaylist(withList, id, surahId, reciterId);
    });
    toast.success(`Saved to ${name.trim()}`);
    setCreating(false);
    setName("");
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) setTarget(null); }}>
      <DialogContent className="z-[1100] max-w-sm gap-0 p-0">
        <DialogHeader className="px-5 pb-3 pt-5 text-left">
          <DialogTitle>Save to…</DialogTitle>
          <DialogDescription>{surahName}, recited by {getReciterShortName(reciterId)}</DialogDescription>
        </DialogHeader>
        <ul className="max-h-[50vh] overflow-y-auto px-2">
          {rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={row.saved}
                onClick={() => toggle(row.id, row.name, row.saved)}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted"
              >
                <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded border", row.saved ? "border-foreground bg-foreground text-background" : "border-muted-foreground")}>
                  {row.saved && <Check className="h-3.5 w-3.5" />}
                </span>
                <span className="flex-1 truncate">{row.name}</span>
                <row.icon className="h-4 w-4 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <div className="border-t border-border p-3">
          {creating ? (
            <form onSubmit={create} className="space-y-3 px-1">
              <label className="block text-sm font-medium" htmlFor="new-playlist">Playlist name</label>
              <input
                id="new-playlist"
                autoFocus
                value={name}
                maxLength={MAX_PLAYLIST_NAME}
                onChange={(e) => setName(e.target.value)}
                placeholder="For example, Friday surahs"
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCreating(false)} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-muted">Cancel</button>
                <button type="submit" disabled={!name.trim()} className="h-9 rounded-full bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50">Create and save</button>
              </div>
            </form>
          ) : (
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setCreating(true)} className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium hover:bg-muted">
                <Plus className="h-4 w-4" />New playlist
              </button>
              <Link href="/library#playlists" onClick={() => setTarget(null)} className="rounded-full px-3 py-2 text-sm text-muted-foreground hover:text-foreground">
                Your playlists
              </Link>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
