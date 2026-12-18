"use client";

import { memo } from "react";
import Link from "next/link";
import { ArrowDownToLine, BookOpen, Download, ListEnd, ListPlus, ListStart, Loader2, MoreVertical, Pause, Play, Share2, Trash2, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SurahCover } from "@/components/listen/SurahCover";
import { formatLength } from "@/lib/listen";
import type { Surah } from "@/lib/quran-api";
import { cn } from "@/lib/utils";

export type DownloadState = "saved" | "downloading" | "queued" | "none";

type SurahAction = (surah: Surah, reciterId: number) => void;

export interface SurahCardProps {
  surah: Surah;
  /** The recitation this card plays, downloads and saves. */
  reciterId: number;
  /** Seconds, when known. */
  length?: number;
  /** 0–1, how far listening reached. */
  progress?: number;
  /** Third line; defaults to the verse count. */
  detail?: string;
  /** Where the card and title link to. */
  href?: string;
  download: DownloadState;
  /** This surah is loaded in the player. */
  isCurrent: boolean;
  isPlaying: boolean;
  isPending: boolean;
  onPlay: SurahAction;
  onTogglePlay: () => void;
  onPlayNext?: SurahAction;
  onAddToQueue?: SurahAction;
  onSave?: SurahAction;
  onShare?: SurahAction;
  onDownload?: SurahAction;
  onRemoveDownload?: SurahAction;
  onRemove?: (surah: Surah) => void;
  removeLabel?: string;
  className?: string;
}

function SurahCardInner({
  surah, reciterId, length, progress, detail, href, download, isCurrent, isPlaying, isPending,
  onPlay, onTogglePlay, onPlayNext, onAddToQueue, onSave, onShare, onDownload, onRemoveDownload, onRemove, removeLabel = "Remove from history", className,
}: SurahCardProps) {
  const link = href ?? `/read/${surah.id}`;
  const playing = isCurrent && isPlaying;
  const playLabel = playing ? `Pause ${surah.name_simple}` : `Play ${surah.name_simple}`;

  return (
    <article className={cn("group relative min-w-0", className)}>
      <div className="relative">
        <Link
          href={link}
          className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          aria-label={`${surah.name_simple}, open reader`}
        >
          <SurahCover surah={surah} className="aspect-video rounded-xl">
            {download === "saved" && (
              <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
                <ArrowDownToLine className="h-3 w-3" aria-hidden />
                Saved
              </span>
            )}
            {length ? (
              <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-medium tabular-nums text-white">
                {formatLength(length)}
              </span>
            ) : null}
            {progress !== undefined && progress > 0 && (
              <span className="absolute inset-x-0 bottom-0 h-1 bg-black/25" aria-hidden>
                <span className="block h-full bg-current" style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }} />
              </span>
            )}
          </SurahCover>
        </Link>

        <button
          type="button"
          onClick={() => (isCurrent ? onTogglePlay() : onPlay(surah, reciterId))}
          aria-label={playLabel}
          title={playLabel}
          className={cn(
            "absolute bottom-2 left-2 grid h-10 w-10 place-items-center rounded-full bg-background text-foreground shadow-md",
            "outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring",
            playing || isPending ? "opacity-100" : "md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100",
          )}
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : playing ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          )}
        </button>
      </div>

      <div className="mt-3 flex items-start gap-1">
        <Link href={link} className="min-w-0 flex-1 rounded outline-none focus-visible:ring-2 focus-visible:ring-ring" tabIndex={-1}>
          <h3 className="truncate text-[15px] font-semibold leading-snug text-foreground">
            <span className="mr-1.5 tabular-nums text-muted-foreground">{surah.id}</span>
            {surah.name_simple}
          </h3>
          <p className="truncate text-sm text-muted-foreground">{surah.translated_name.name}</p>
          <p className={cn("truncate text-sm", isCurrent ? "text-foreground" : "text-muted-foreground")}>
            {isCurrent ? (isPlaying ? "Playing now" : "Paused") : detail ?? `${surah.verses_count} verses`}
          </p>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            className="-mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`More options for ${surah.name_simple}`}
          >
            <MoreVertical className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onSelect={() => (isCurrent ? onTogglePlay() : onPlay(surah, reciterId))} className="gap-3">
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {playing ? "Pause" : "Play"}
            </DropdownMenuItem>
            {onPlayNext && !isCurrent && (
              <DropdownMenuItem onSelect={() => onPlayNext(surah, reciterId)} className="gap-3">
                <ListStart className="h-4 w-4" />Play next
              </DropdownMenuItem>
            )}
            {onAddToQueue && !isCurrent && (
              <DropdownMenuItem onSelect={() => onAddToQueue(surah, reciterId)} className="gap-3">
                <ListEnd className="h-4 w-4" />Add to queue
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild className="gap-3">
              <Link href={link}><BookOpen className="h-4 w-4" />Open reader</Link>
            </DropdownMenuItem>
            {(onSave || onShare) && <DropdownMenuSeparator />}
            {onSave && (
              <DropdownMenuItem onSelect={() => onSave(surah, reciterId)} className="gap-3">
                <ListPlus className="h-4 w-4" />Save to playlist
              </DropdownMenuItem>
            )}
            {onShare && (
              <DropdownMenuItem onSelect={() => onShare(surah, reciterId)} className="gap-3">
                <Share2 className="h-4 w-4" />Share
              </DropdownMenuItem>
            )}
            {(onDownload || onRemoveDownload) && <DropdownMenuSeparator />}
            {download === "none" && onDownload && (
              <DropdownMenuItem onSelect={() => onDownload(surah, reciterId)} className="gap-3">
                <Download className="h-4 w-4" />Download for offline
              </DropdownMenuItem>
            )}
            {(download === "downloading" || download === "queued") && (
              <DropdownMenuItem disabled className="gap-3">
                <Loader2 className="h-4 w-4 animate-spin" />{download === "queued" ? "Waiting to download" : "Downloading"}
              </DropdownMenuItem>
            )}
            {download === "saved" && onRemoveDownload && (
              <DropdownMenuItem onSelect={() => onRemoveDownload(surah, reciterId)} className="gap-3">
                <Trash2 className="h-4 w-4" />Remove download
              </DropdownMenuItem>
            )}
            {onRemove && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => onRemove(surah)} className="gap-3">
                  <X className="h-4 w-4" />{removeLabel}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}

export const SurahCard = memo(SurahCardInner);
