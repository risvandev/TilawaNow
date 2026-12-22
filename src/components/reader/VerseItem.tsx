"use client";

import { Fragment, memo } from "react";
import { Bookmark, BookOpenText, Copy, ListMusic, Loader2, MoreHorizontal, Pause, Play, Repeat1, Share2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Verse } from "@/lib/quran-api";
import { cn } from "@/lib/utils";
import { QuranWord } from "./QuranWord";

/** Translation text without its footnote markers or markup. */
export function plainTranslation(verse: Verse) {
  const text = verse.translations?.[0]?.text;
  return text ? text.replace(/<sup[^>]*>.*?<\/sup>/gi, "").replace(/<[^>]*>/g, "").replace(/\s+([,.;:!?])/g, "$1").trim() : "";
}

export interface VerseActions {
  onPlayFrom: (verse: Verse) => void;
  onPlayKey: (verseKey: string) => void;
  onPlayOnly: (verse: Verse) => void;
  onRepeat: (verse: Verse) => void;
  onTogglePlay: () => void;
  onToggleMark: (verse: Verse) => void;
  onCopy: (verse: Verse) => void;
  onShare: (verse: Verse) => void;
  onTafsir: (verse: Verse) => void;
}

const iconButton = "grid h-9 w-9 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";

/** One verse in the verse-by-verse view: Arabic, then its translation. */
export const VerseItem = memo(function VerseItem({
  verse,
  script,
  showMeaning,
  showTransliteration,
  showTranslation,
  isCurrent,
  isPlaying,
  isLoading,
  highlightedWord,
  marked,
  repeating,
  hasAudio,
  centered,
  actions,
}: {
  verse: Verse;
  script: string;
  showMeaning: boolean;
  showTransliteration: boolean;
  showTranslation: boolean;
  isCurrent: boolean;
  isPlaying: boolean;
  isLoading: boolean;
  highlightedWord: number | null;
  marked: boolean;
  repeating: boolean;
  hasAudio: boolean;
  centered?: boolean;
  actions: VerseActions;
}) {
  const playing = isCurrent && isPlaying;
  const translation = showTranslation ? plainTranslation(verse) : "";

  return (
    <article
      id={`verse-${verse.verse_key}`}
      data-ayah-id={verse.verse_number}
      aria-label={`Verse ${verse.verse_key}`}
      className={cn(
        "relative -mx-3 rounded-2xl px-3 py-5 md:-mx-5 md:px-5 md:py-7",
        isCurrent && "bg-muted/50",
      )}
    >
      <div className="mb-3 flex items-center gap-1">
        <span className={cn(
          "mr-1 inline-flex h-7 min-w-[2.75rem] items-center justify-center rounded-full px-2.5 text-xs font-medium tabular-nums",
          isCurrent ? "bg-foreground text-background" : "bg-muted text-muted-foreground",
        )}>
          {verse.verse_key}
        </span>
        {hasAudio && (
          <button
            type="button"
            onClick={() => (isCurrent ? actions.onTogglePlay() : actions.onPlayFrom(verse))}
            className={iconButton}
            aria-label={playing ? `Pause verse ${verse.verse_key}` : `Play from verse ${verse.verse_key}`}
            title={playing ? "Pause" : "Play from here"}
          >
            {isCurrent && isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          </button>
        )}
        <button
          type="button"
          onClick={() => actions.onToggleMark(verse)}
          className={cn(iconButton, marked && "text-foreground")}
          aria-pressed={marked}
          aria-label={marked ? `Remove mark from verse ${verse.verse_key}` : `Mark verse ${verse.verse_key}`}
          title={marked ? "Marked" : "Mark"}
        >
          <Bookmark className={cn("h-4 w-4", marked && "fill-current")} />
        </button>
        <button type="button" onClick={() => actions.onTafsir(verse)} className={cn(iconButton, "hidden sm:grid")} aria-label={`Tafsir of verse ${verse.verse_key}`} title="Tafsir">
          <BookOpenText className="h-4 w-4" />
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger className={iconButton} aria-label={`More for verse ${verse.verse_key}`}>
            <MoreHorizontal className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {hasAudio && (
              <>
                <DropdownMenuItem onSelect={() => actions.onPlayOnly(verse)} className="gap-3"><ListMusic className="h-4 w-4" />Play this verse only</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => actions.onRepeat(verse)} className="gap-3">
                  <Repeat1 className="h-4 w-4" />{repeating ? "Stop repeating" : "Repeat this verse"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem onSelect={() => actions.onTafsir(verse)} className="gap-3"><BookOpenText className="h-4 w-4" />Tafsir</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => actions.onCopy(verse)} className="gap-3"><Copy className="h-4 w-4" />Copy verse</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => actions.onShare(verse)} className="gap-3"><Share2 className="h-4 w-4" />Share link</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {repeating && <span className="ml-1 inline-flex items-center gap-1 text-xs text-muted-foreground"><Repeat1 className="h-3.5 w-3.5" />Repeating</span>}
      </div>

      <p
        dir="rtl"
        lang="ar"
        className={cn("reader-arabic font-arabic text-foreground", centered ? "text-center" : "text-right")}
      >
        {verse.words?.length ? verse.words.map((word, index, words) => (
          <Fragment key={word.id}>
            <QuranWord
              word={word}
              verseNumber={verse.verse_number}
              script={script}
              showMeaning={showMeaning}
              showTransliteration={showTransliteration}
              highlighted={highlightedWord === word.position}
            />
            {words[index + 1]?.char_type_name === "pause" ? "" : " "}
          </Fragment>
        )) : verse.text_uthmani}
      </p>

      {translation && <p className="reader-translation mt-4 max-w-[72ch] text-foreground/80">{translation}</p>}
    </article>
  );
}, (a, b) =>
  a.verse.id === b.verse.id && a.isCurrent === b.isCurrent && a.isPlaying === b.isPlaying
  && a.highlightedWord === b.highlightedWord && a.marked === b.marked && a.repeating === b.repeating
  && a.hasAudio === b.hasAudio && a.script === b.script && a.showMeaning === b.showMeaning
  && a.showTransliteration === b.showTransliteration && a.showTranslation === b.showTranslation
  && (a.isCurrent ? a.isLoading === b.isLoading : true) && a.actions === b.actions);
