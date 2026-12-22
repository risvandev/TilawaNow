"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Maximize, Minimize, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { QuranWord } from "@/components/reader/QuranWord";
import { plainTranslation } from "@/components/reader/VerseItem";
import { getPreferredReciterId, getReciterShortName, reciterFromAudioUrl, type Surah, type Verse } from "@/lib/quran-api";
import { cn } from "@/lib/utils";

type Word = NonNullable<Verse["words"]>[number];

// Long verses are shown a part at a time, like subtitles, so the text stays large.
const MAX_WORDS_ON_SCREEN = 14;
const HIDE_CONTROLS_AFTER = 2800;

function splitWords(words: Word[]): Word[][] {
  if (words.length <= MAX_WORDS_ON_SCREEN) return [words];
  const parts = Math.ceil(words.length / MAX_WORDS_ON_SCREEN);
  const size = Math.ceil(words.length / parts);
  const out: Word[][] = [];
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size));
  // Keep the end-of-verse sign with the last words, never alone.
  const last = out[out.length - 1];
  if (out.length > 1 && last.every((w) => w.char_type_name !== "word")) out[out.length - 2].push(...out.pop()!);
  return out;
}

const arabicFit = (count: number) => (count <= 3 ? 1.25 : count <= 6 ? 1 : count <= 10 ? 0.84 : 0.7);
const translationFit = (length: number) => (length <= 120 ? 1.15 : length <= 260 ? 1 : length <= 450 ? 0.86 : 0.76);

const clock = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
};

interface WatchViewProps {
  surah: Surah;
  verses: Verse[];
  script: string;
  showTranslation: boolean;
  hasAudio: boolean;
  /** The verse shown before this surah is playing. */
  selectedKey: string | null;
  onSelect: (verseKey: string) => void;
  onPlayFrom: (verseKey: string) => void;
}

export function WatchView({ surah, verses, script, showTranslation, hasAudio, selectedKey, onSelect, onPlayFrom }: WatchViewProps) {
  const {
    isPlaying, isLoading, currentVerseKey, currentWordPosition, currentSurah, currentVerse,
    togglePlay, playNext, playPrev, surahCurrentTime, surahDuration, seekSurah,
  } = useAudioPlayer();

  const stageRef = useRef<HTMLDivElement>(null);
  const translationRef = useRef<HTMLParagraphElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  // iPhone browsers can't show part of a page full screen.
  const [canFullscreen, setCanFullscreen] = useState(false);
  useEffect(() => { setCanFullscreen(!!document.fullscreenEnabled); }, []);
  const [idle, setIdle] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout>>();

  const started = currentSurah?.id === surah.id && !!currentVerseKey?.startsWith(`${surah.id}:`);
  const playing = started && isPlaying;
  const shownKey = (started ? currentVerseKey : selectedKey) ?? verses[0]?.verse_key;
  const index = Math.max(0, verses.findIndex((v) => v.verse_key === shownKey));
  const verse = verses[index];

  const parts = useMemo(() => splitWords(verse?.words ?? []), [verse]);
  const lastPartRef = useRef(0);
  const highlighted = started ? currentWordPosition : -1;
  const found = parts.findIndex((part) => part.some((w) => w.char_type_name === "word" && w.position === highlighted));
  // Between words the highlight is briefly empty: stay on the part being recited.
  const partIndex = found >= 0 ? found : started && lastPartRef.current < parts.length ? lastPartRef.current : 0;
  useEffect(() => { lastPartRef.current = partIndex; }, [partIndex]);
  useEffect(() => { lastPartRef.current = 0; }, [shownKey]);
  const part = parts[partIndex] ?? [];
  const wordCount = part.filter((w) => w.char_type_name === "word").length;

  const translation = verse && showTranslation ? plainTranslation(verse) : "";

  // Long translations scroll along with the recitation.
  const verseWords = (verse?.words ?? []).filter((w) => w.char_type_name === "word");
  const at = verseWords.findIndex((w) => w.position === highlighted);
  const progressInVerse = verseWords.length > 1 && at >= 0 ? at / (verseWords.length - 1) : 0;
  useEffect(() => {
    const element = translationRef.current;
    if (!element) return;
    const room = element.scrollHeight - element.clientHeight;
    element.scrollTo({ top: room > 0 ? room * progressInVerse : 0, behavior: "smooth" });
  }, [progressInVerse, shownKey]);

  const reciterId = (started ? reciterFromAudioUrl(currentVerse?.audio?.url) : null) ?? getPreferredReciterId();
  const showBismillah = verse?.verse_number === 1 && surah.id !== 1 && surah.id !== 9;

  // --- Actions -----------------------------------------------------------

  const play = useCallback(() => {
    if (!hasAudio || !verse) return;
    if (started) togglePlay();
    else onPlayFrom(verse.verse_key);
  }, [hasAudio, verse, started, togglePlay, onPlayFrom]);

  const step = useCallback((delta: 1 | -1) => {
    if (started) { (delta > 0 ? playNext : playPrev)(); return; }
    const next = verses[index + delta];
    if (next) onSelect(next.verse_key);
  }, [started, playNext, playPrev, verses, index, onSelect]);

  const toggleFullscreen = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage.requestFullscreen?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Controls fade out while playing and the pointer rests.
  const wake = useCallback(() => {
    setIdle(false);
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setIdle(true), HIDE_CONTROLS_AFTER);
  }, []);
  useEffect(() => {
    if (!playing) { setIdle(false); clearTimeout(idleTimer.current); return; }
    wake();
    return () => clearTimeout(idleTimer.current);
  }, [playing, wake]);

  // Keyboard, as on video sites: Space or K, arrows, F.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      if (target?.closest("[role=dialog], [role=menu]")) return;
      const onButton = target?.tagName === "BUTTON" && !stageRef.current?.contains(target);
      const key = event.key.toLowerCase();
      if ((key === " " && !onButton) || key === "k") { event.preventDefault(); play(); wake(); }
      else if (key === "arrowright") { event.preventDefault(); step(1); wake(); }
      else if (key === "arrowleft") { event.preventDefault(); step(-1); wake(); }
      else if (key === "f") { event.preventDefault(); toggleFullscreen(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [play, step, toggleFullscreen, wake]);

  if (!verse) return null;

  const total = verses.length;
  const fraction = started && surahDuration > 0
    ? Math.min(1, surahCurrentTime / surahDuration)
    : total > 1 ? index / (total - 1) : 0;

  const seekTo = (value: number) => {
    if (started && surahDuration > 0) { seekSurah(value * surahDuration); return; }
    const target = verses[Math.min(total - 1, Math.round(value * (total - 1)))];
    if (target) onSelect(target.verse_key);
  };

  const meccan = surah.revelation_place.toLowerCase().startsWith("mak");
  const controlButton = "grid h-10 w-10 place-items-center rounded-full outline-none transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/80 disabled:opacity-40";

  return (
    <div
      ref={stageRef}
      className="watch-stage -mx-4 aspect-[4/5] select-none sm:mx-0 sm:aspect-video sm:rounded-2xl"
      style={{ "--watch-hue": meccan ? 34 : 158 } as React.CSSProperties}
      data-playing={playing || undefined}
      data-idle={idle || undefined}
      onPointerMove={playing ? wake : undefined}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest(".watch-chrome")) return;
        if (!hasAudio) return;
        if (window.matchMedia("(hover: none)").matches && playing && idle) { wake(); return; }
        play();
      }}
      onDoubleClick={(event) => { if (!(event.target as HTMLElement).closest(".watch-chrome")) toggleFullscreen(); }}
    >
      <div className="watch-bg" aria-hidden />
      <p dir="rtl" lang="ar" aria-hidden className="watch-watermark font-calligraphy">{surah.name_arabic}</p>

      {/* The verse */}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3cqh] px-[7cqw] pb-[16cqh] pt-[14cqh] text-center">
        {showBismillah && partIndex === 0 && (
          <p dir="rtl" lang="ar" className="watch-bismillah font-arabic">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>
        )}
        <p
          key={`${verse.verse_key}-${partIndex}`}
          dir="rtl"
          lang="ar"
          className="watch-arabic watch-in font-arabic"
          style={{ "--watch-fit": arabicFit(wordCount) } as React.CSSProperties}
        >
          {part.length ? part.map((word, i) => (
            <Fragment key={word.id}>
              <QuranWord word={word} verseNumber={verse.verse_number} script={script} showMeaning={false} showTransliteration={false} highlighted={highlighted === word.position} />
              {part[i + 1]?.char_type_name === "pause" ? "" : " "}
            </Fragment>
          )) : verse.text_uthmani}
        </p>
        {translation && (
          <p
            key={`t-${verse.verse_key}`}
            ref={translationRef}
            className="watch-translation watch-in"
            data-long={translation.length > 380 || undefined}
            style={{ "--watch-tfit": translationFit(translation.length), animationDelay: "120ms" } as React.CSSProperties}
          >
            {translation}
          </p>
        )}
      </div>

      {/* Start: the verse is dimmed behind the play button, like a video not yet started. */}
      {!started && hasAudio && (
        <div className="watch-chrome absolute inset-0 grid place-items-center bg-black/45">
          <button
            type="button"
            onClick={(event) => { event.stopPropagation(); play(); }}
            aria-label={`Play ${surah.name_simple} from verse ${verse.verse_number}`}
            className="grid h-16 w-16 place-items-center rounded-full bg-white/95 text-black shadow-lg outline-none transition-transform hover:scale-105 focus-visible:ring-4 focus-visible:ring-white/50"
          >
            <Play className="ml-1 h-7 w-7 fill-current" />
          </button>
        </div>
      )}
      {/* Title */}
      <div className="watch-chrome watch-top pointer-events-none absolute inset-x-0 top-0 px-5 pb-10 pt-4 text-left sm:px-6">
        <p className="text-[15px] font-semibold leading-tight">{surah.id}. {surah.name_simple}</p>
        <p className="mt-0.5 text-[13px] text-white/70">{getReciterShortName(reciterId)}, verse {verse.verse_number} of {total}</p>
      </div>

      {started && isLoading && (
        <Loader2 aria-label="Loading" className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 animate-spin text-white/80" />
      )}

      {/* Controls */}
      <div className="watch-chrome watch-bottom absolute inset-x-0 bottom-0 px-3 pb-2 pt-10 sm:px-4">
        <div className="group relative mx-1 flex h-4 items-center">
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/25 transition-[height] group-hover:h-1.5">
            <div className="h-full rounded-full bg-[hsl(var(--watch-hue)_70%_62%)]" style={{ width: `${fraction * 100}%` }} />
          </div>
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(fraction * 1000)}
            onChange={(event) => seekTo(Number(event.target.value) / 1000)}
            aria-label="Position in surah"
            aria-valuetext={started ? `${clock(surahCurrentTime)} of ${clock(surahDuration)}` : `Verse ${verse.verse_number} of ${total}`}
            className="absolute inset-0 w-full cursor-pointer opacity-0"
          />
        </div>
        <div className="flex items-center gap-1 text-white">
          <button type="button" onClick={() => step(-1)} disabled={!started && index === 0} aria-label="Previous verse" title="Previous verse (←)" className={controlButton}>
            <SkipBack className="h-5 w-5 fill-current" />
          </button>
          <button type="button" onClick={play} disabled={!hasAudio} aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause (Space)" : "Play (Space)"} className={controlButton}>
            {playing ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-0.5 h-6 w-6 fill-current" />}
          </button>
          <button type="button" onClick={() => step(1)} disabled={!started && index === total - 1} aria-label="Next verse" title="Next verse (→)" className={controlButton}>
            <SkipForward className="h-5 w-5 fill-current" />
          </button>
          <span className="ml-2 text-[13px] tabular-nums text-white/85">
            {started ? `${clock(surahCurrentTime)} / ${clock(surahDuration)}` : `Verse ${verse.verse_number} / ${total}`}
          </span>
          {canFullscreen && (
            <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"} title={fullscreen ? "Exit full screen (F)" : "Full screen (F)"} className={cn(controlButton, "ml-auto")}>
              {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
