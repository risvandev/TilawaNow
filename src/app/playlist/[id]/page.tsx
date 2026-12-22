"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, MoreVertical, Pencil, Play, Shuffle, Trash2, X } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SurahCover } from "@/components/listen/SurahCover";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { useUpNext, type QueueItem } from "@/contexts/UpNextContext";
import { useSurahs } from "@/hooks/use-quran-queries";
import { reciterFromAudioUrl } from "@/lib/listen";
import { getReciterShortName } from "@/lib/quran-api";
import {
  LISTEN_LATER_ID, MAX_PLAYLIST_NAME, deletePlaylist, moveInPlaylist, removeFromPlaylist, renamePlaylist,
} from "@/lib/user-data/model";
import { updateUserData, useUserData } from "@/lib/user-data/store";
import { cn } from "@/lib/utils";

export default function PlaylistPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { playlists } = useUserData();
  const { data: surahs = [] } = useSurahs();
  const { playAll } = useUpNext();
  const { currentSurah, currentVerse, isPlaying } = useAudioPlayer();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isLater = id === LISTEN_LATER_ID;
  const playlist = playlists.find((p) => p.id === id) ?? (isLater
    ? { id, name: "Listen later", items: [], created_at: "", updated_at: "" }
    : undefined);
  const byId = useMemo(() => new Map(surahs.map((s) => [s.id, s])), [surahs]);
  const playingReciter = reciterFromAudioUrl(currentVerse?.audio?.url);

  if (!playlist) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-xl font-semibold">This playlist isn’t on this device</h1>
        <p className="mt-2 text-sm text-muted-foreground">Playlists are saved in the browser where you made them. It may have been deleted, or made on another device.</p>
        <Link href="/library#playlists" className="mt-6 inline-flex h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background">Your playlists</Link>
      </div>
    );
  }

  const items: QueueItem[] = playlist.items.map((i) => ({ surahId: i.surah_id, reciterId: i.reciter_id }));
  const first = byId.get(playlist.items[0]?.surah_id ?? 0);
  const playFrom = (index: number) => void playAll(items.slice(index), playlist.name);
  const shuffle = () => {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    void playAll(shuffled, playlist.name);
  };
  const saveName = (event: React.FormEvent) => {
    event.preventDefault();
    updateUserData((data) => renamePlaylist(data, playlist.id, name));
    setRenaming(false);
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 md:px-6">
      <header className="flex flex-col gap-6 md:flex-row md:items-end">
        {first ? (
          <SurahCover surah={first} size="lg" className="aspect-video w-full rounded-2xl md:w-80" />
        ) : (
          <div className="grid aspect-video w-full place-items-center rounded-2xl bg-muted text-sm text-muted-foreground md:w-80">Empty playlist</div>
        )}
        <div className="min-w-0 flex-1">
          {renaming ? (
            <form onSubmit={saveName} className="flex flex-wrap items-center gap-2">
              <label htmlFor="playlist-name" className="sr-only">Playlist name</label>
              <input
                id="playlist-name"
                autoFocus
                value={name}
                maxLength={MAX_PLAYLIST_NAME}
                onChange={(e) => setName(e.target.value)}
                className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-xl font-bold outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <button type="submit" disabled={!name.trim()} className="h-10 rounded-full bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50">Save</button>
              <button type="button" onClick={() => setRenaming(false)} className="h-10 rounded-full px-4 text-sm font-medium hover:bg-muted">Cancel</button>
            </form>
          ) : (
            <h1 className="break-words text-3xl font-bold tracking-tight text-foreground">{playlist.name}</h1>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            {playlist.items.length} {playlist.items.length === 1 ? "recitation" : "recitations"}, saved on this device
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => playFrom(0)} disabled={!items.length} className="inline-flex h-9 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50">
              <Play className="h-4 w-4 fill-current" />Play all
            </button>
            <button type="button" onClick={shuffle} disabled={items.length < 2} className="inline-flex h-9 items-center gap-2 rounded-full bg-muted px-4 text-sm font-medium disabled:opacity-50">
              <Shuffle className="h-4 w-4" />Shuffle
            </button>
            {!isLater && (
              <button type="button" onClick={() => { setName(playlist.name); setRenaming(true); }} className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                <Pencil className="h-4 w-4" />Rename
              </button>
            )}
            {(!isLater || items.length > 0) && (
              <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                <Trash2 className="h-4 w-4" />{isLater ? "Clear" : "Delete"}
              </button>
            )}
          </div>
        </div>
      </header>

      {items.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-dashed border-border px-5 py-8 text-sm text-muted-foreground">
          {isLater ? "Nothing saved yet." : "This playlist is empty."} Open a surah’s menu and choose Save to playlist. <Link href="/" className="font-medium text-foreground underline underline-offset-4">Find surahs</Link>
        </p>
      ) : (
        <ol className="mt-8 divide-y divide-border">
          {playlist.items.map((item, index) => {
            const surah = byId.get(item.surah_id);
            const current = currentSurah?.id === item.surah_id && playingReciter === item.reciter_id;
            return (
              <li key={`${item.surah_id}:${item.reciter_id}`} className="flex items-center gap-3 py-2">
                <span className="w-6 shrink-0 text-right text-sm tabular-nums text-muted-foreground">{index + 1}</span>
                <button type="button" onClick={() => playFrom(index)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Play ${surah?.name_simple ?? "surah"} and the rest of the playlist`}>
                  {surah && <SurahCover surah={surah} size="sm" className="aspect-video w-28 shrink-0 rounded-lg" />}
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-foreground">{surah?.name_simple ?? `Surah ${item.surah_id}`}</span>
                    <span className={cn("block truncate text-sm", current ? "text-foreground" : "text-muted-foreground")}>
                      {current ? (isPlaying ? "Playing now" : "Paused") : getReciterShortName(item.reciter_id)}
                    </span>
                  </span>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring" aria-label={`More options for ${surah?.name_simple ?? "surah"}`}>
                    <MoreVertical className="h-4 w-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem disabled={index === 0} onSelect={() => updateUserData((d) => moveInPlaylist(d, playlist.id, index, index - 1))} className="gap-3"><ArrowUp className="h-4 w-4" />Move up</DropdownMenuItem>
                    <DropdownMenuItem disabled={index === items.length - 1} onSelect={() => updateUserData((d) => moveInPlaylist(d, playlist.id, index, index + 1))} className="gap-3"><ArrowDown className="h-4 w-4" />Move down</DropdownMenuItem>
                    <DropdownMenuItem asChild className="gap-3"><Link href={`/read/${item.surah_id}`}>Open reader</Link></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => updateUserData((d) => removeFromPlaylist(d, playlist.id, item.surah_id, item.reciter_id))} className="gap-3"><X className="h-4 w-4" />Remove from playlist</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ol>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{isLater ? "Clear Listen later?" : `Delete “${playlist.name}”?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {isLater
                ? "Removes everything saved to Listen later on this device."
                : "The playlist is removed from this device. Downloads and history aren’t affected."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                updateUserData((d) => deletePlaylist(d, playlist.id));
                if (!isLater) router.push("/library#playlists");
              }}
            >
              {isLater ? "Clear" : "Delete playlist"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
