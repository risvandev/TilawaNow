"use client";

import { memo } from "react";
import Link from "next/link";
import { ArrowDownToLine, Bookmark, BookmarkCheck, BookOpen, Download, Headphones, MoreVertical, RotateCcw } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SurahCover } from "@/components/listen/SurahCover";
import type { Surah } from "@/lib/quran-api";
import { cn } from "@/lib/utils";

/** Pages of the standard 604-page mushaf the surah spans. */
export function pageCount(surah: Surah) {
  const [start, end] = surah.pages ?? [];
  return start && end ? end - start + 1 : 0;
}

export function pagesLabel(surah: Surah) {
  const pages = pageCount(surah);
  if (!pages) return "";
  return pages === 1 ? "1 page" : `${pages} pages`;
}

export interface ReadCardProps {
  surah: Surah;
  /** Verse reading reached, if the surah was opened before. */
  readTo?: number;
  /** Verse with a mark, shown under the title. */
  markedVerse?: number;
  surahMarked: boolean;
  saved: boolean;
  onListen: (surah: Surah) => void;
  onToggleSurahMark: (surah: Surah) => void;
  onDownload?: (surah: Surah) => void;
  className?: string;
}

/** A surah as a reading item: the cover links into the reader. */
function ReadCardInner({ surah, readTo, markedVerse, surahMarked, saved, onListen, onToggleSurahMark, onDownload, className }: ReadCardProps) {
  const resume = readTo && readTo > 1 && readTo < surah.verses_count;
  const href = resume ? `/read/${surah.id}?verse=${readTo}` : markedVerse ? `/read/${surah.id}?verse=${markedVerse}` : `/read/${surah.id}`;
  const progress = readTo ? readTo / surah.verses_count : 0;
  const [firstPage] = surah.pages ?? [];

  const detail = resume
    ? `Verse ${readTo} of ${surah.verses_count}`
    : markedVerse
      ? `Marked at verse ${markedVerse}`
      : `${surah.verses_count} verses${firstPage ? `, from page ${firstPage}` : ""}`;

  return (
    <article className={cn("group relative min-w-0", className)}>
      <Link
        href={href}
        aria-label={`Read ${surah.name_simple}${resume ? `, continue at verse ${readTo}` : ""}`}
        className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <SurahCover surah={surah} className="aspect-video rounded-xl">
          {saved && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
              <ArrowDownToLine className="h-3 w-3" aria-hidden />Saved
            </span>
          )}
          {surahMarked && (
            <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-md bg-black/70 text-white" title="Marked">
              <BookmarkCheck className="h-3.5 w-3.5" aria-label="Marked" />
            </span>
          )}
          <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-medium tabular-nums text-white">
            {pagesLabel(surah)}
          </span>
          {progress > 0 && (
            <span className="absolute inset-x-0 bottom-0 h-1 bg-black/25" aria-hidden>
              <span className="block h-full bg-current" style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }} />
            </span>
          )}
          <span className="absolute inset-0 grid place-items-center bg-black/0 opacity-0 transition-opacity group-hover:bg-black/25 group-hover:opacity-100" aria-hidden>
            <span className="inline-flex items-center gap-2 rounded-full bg-background px-4 py-2 text-sm font-medium text-foreground shadow-md">
              <BookOpen className="h-4 w-4" />{resume ? "Continue" : "Read"}
            </span>
          </span>
        </SurahCover>
      </Link>

      <div className="mt-3 flex items-start gap-1">
        <Link href={href} tabIndex={-1} className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold leading-snug text-foreground">
            <span className="mr-1.5 tabular-nums text-muted-foreground">{surah.id}</span>
            {surah.name_simple}
          </h3>
          <p className="truncate text-sm text-muted-foreground">{surah.translated_name.name}</p>
          <p className={cn("truncate text-sm", resume || markedVerse ? "text-foreground" : "text-muted-foreground")}>{detail}</p>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            className="-mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`More options for ${surah.name_simple}`}
          >
            <MoreVertical className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem asChild className="gap-3">
              <Link href={href}><BookOpen className="h-4 w-4" />{resume ? `Continue at verse ${readTo}` : "Read"}</Link>
            </DropdownMenuItem>
            {resume && (
              <DropdownMenuItem asChild className="gap-3">
                <Link href={`/read/${surah.id}`}><RotateCcw className="h-4 w-4" />Start from verse 1</Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => onListen(surah)} className="gap-3">
              <Headphones className="h-4 w-4" />Listen
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onToggleSurahMark(surah)} className="gap-3">
              {surahMarked ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              {surahMarked ? "Remove mark" : "Mark surah"}
            </DropdownMenuItem>
            {onDownload && !saved && (
              <DropdownMenuItem onSelect={() => onDownload(surah)} className="gap-3">
                <Download className="h-4 w-4" />Download for offline
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}

export const ReadCard = memo(ReadCardInner);
