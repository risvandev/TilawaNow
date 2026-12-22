"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Loader2, Maximize, Minimize, Pause, PictureInPicture2, Play, Repeat, Repeat1, SkipBack, SkipForward, Volume1, Volume2, VolumeX,
} from "lucide-react";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { QuranWord, wordMeasureHtml } from "@/components/reader/QuranWord";
import { getPreferredReciterId, getReciterShortName, reciterFromAudioUrl, type Surah, type Verse } from "@/lib/quran-api";
import { cn } from "@/lib/utils";
import { usePipPlayer } from "@/hooks/usePipPlayer";
import { setWatchingSurah } from "@/lib/watch-state";

/** Words [from, to) of one verse. */
type Piece = { verse: number; from: number; to: number };
/** What is on screen at once: whole verses, or part of a verse too long to fit. */
type Screen = Piece[];

const BISMILLAH = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";
const HIDE_CONTROLS_AFTER = 2800;
const RATES = [0.75, 1, 1.25, 1.5, 2];
// Leave some air below the last line rather than filling the stage edge to edge.
const FILL = 0.9;

const clock = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
};

/**
 * Splits the surah into screens: as many whole verses as fit comfortably,
 * and verses too long for one screen into parts. `fits` measures real text.
 */
function layoutScreens(verses: Verse[], script: string, fits: (html: string, withBismillah: boolean) => boolean, bismillah: boolean): Screen[] {
  const html = (index: number, from: number, to: number) => {
    const verse = verses[index];
    const words = verse.words ?? [];
    if (!words.length) return `<span>${verse.text_uthmani}</span> `;
    return words.slice(from, to).map((word) => wordMeasureHtml(word, verse.verse_number, script)).join(" ") + " ";
  };

  const screens: Screen[] = [];
  let current: Screen = [];
  let currentHtml = "";
  const first = () => screens.length === 0 && bismillah;
  const close = () => { if (current.length) screens.push(current); current = []; currentHtml = ""; };

  verses.forEach((verse, index) => {
    const count = verse.words?.length || 1;
    const whole = html(index, 0, count);
    if (fits(currentHtml + whole, first())) {
      current.push({ verse: index, from: 0, to: count });
      currentHtml += whole;
      return;
    }
    close();
    if (fits(whole, first())) {
      current = [{ verse: index, from: 0, to: count }];
      currentHtml = whole;
      return;
    }
    // Too long for one screen: show it in parts, like subtitles.
    let from = 0;
    while (from < count) {
      let to = from + 1;
      while (to < count && fits(html(index, from, to + 1), first())) to++;
      if (to >= count) {
        current = [{ verse: index, from, to: count }];
        currentHtml = html(index, from, count);
        break;
      }
      screens.push([{ verse: index, from, to }]);
      from = to;
    }
  });
  close();
  return screens;
}

interface WatchViewProps {
  surah: Surah;
  verses: Verse[];
  script: string;
  hasAudio: boolean;
  /** The verse shown before this surah is playing. */
  selectedKey: string | null;
  onSelect: (verseKey: string) => void;
  onPlayFrom: (verseKey: string) => void;
}

export function WatchView({ surah, verses, script, hasAudio, selectedKey, onSelect, onPlayFrom }: WatchViewProps) {
  const {
    isPlaying, isLoading, currentVerseKey, currentWordPosition, currentSurah, currentVerse,
    togglePlay, playNext, playPrev, surahCurrentTime, surahDuration, seekSurah,
    loopMode, setLoopMode, playbackRate, setPlaybackRate, volume, setVolume,
  } = useAudioPlayer();
  const { openPip, closePip, isPipOpen } = usePipPlayer();
  const [canPip, setCanPip] = useState(false);
  const lastVolume = useRef(1);

  // While this is on screen the mini player steps aside.
  useEffect(() => {
    setWatchingSurah(surah.id);
    setCanPip("documentPictureInPicture" in window);
    return () => setWatchingSurah(null);
  }, [surah.id]);

  const stageRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [screens, setScreens] = useState<Screen[]>([]);
  // Real full screen where the browser allows it; otherwise (iPhone, or
  // turning a phone sideways, which isn't a tap) the stage covers the page.
  const [fullscreen, setFullscreen] = useState(false);
  const [covering, setCovering] = useState(false);
  const autoFullRef = useRef(false);
  const isFull = fullscreen || covering;
  const [idle, setIdle] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout>>();

  const started = currentSurah?.id === surah.id && !!currentVerseKey?.startsWith(`${surah.id}:`);
  const playing = started && isPlaying;
  const shownKey = (started ? currentVerseKey : selectedKey) ?? verses[0]?.verse_key;
  const index = Math.max(0, verses.findIndex((v) => v.verse_key === shownKey));
  const verse = verses[index];
  const highlighted = started ? currentWordPosition : -1;
  const hasBismillah = surah.id !== 1 && surah.id !== 9;

  // --- Fit verses to the stage ---------------------------------------------

  const measure = useCallback(() => {
    const area = areaRef.current;
    const measurer = measureRef.current;
    if (!area || !measurer || !verses.length) return;
    const room = area.clientHeight * FILL;
    const text = measurer.querySelector<HTMLElement>(".watch-arabic")!;
    const bismillah = measurer.querySelector<HTMLElement>(".watch-bismillah")!;
    const fits = (html: string, withBismillah: boolean) => {
      bismillah.style.display = withBismillah ? "" : "none";
      text.innerHTML = html;
      return measurer.scrollHeight <= room;
    };
    setScreens(layoutScreens(verses, script, fits, hasBismillah));
  }, [verses, script, hasBismillah]);

  useLayoutEffect(() => {
    measure();
    const area = areaRef.current;
    if (!area) return;
    let frame = 0;
    let lastWidth = area.clientWidth;
    let lastHeight = area.clientHeight;
    const observer = new ResizeObserver(() => {
      if (area.clientWidth === lastWidth && area.clientHeight === lastHeight) return;
      lastWidth = area.clientWidth;
      lastHeight = area.clientHeight;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(area);
    // Arabic fonts change the width of every word once they load.
    void document.fonts?.ready.then(() => measure());
    document.fonts?.addEventListener?.("loadingdone", measure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.fonts?.removeEventListener?.("loadingdone", measure);
    };
  }, [measure]);

  // The screen holding the verse (and word) being recited.
  const lastScreenRef = useRef(0);
  let screenIndex = -1;
  if (screens.length) {
    const containing = screens.map((screen, i) => (screen.some((piece) => piece.verse === index) ? i : -1)).filter((i) => i >= 0);
    if (containing.length === 1) screenIndex = containing[0];
    else if (containing.length > 1) {
      const words = verse?.words ?? [];
      const at = words.findIndex((w) => w.char_type_name === "word" && w.position === highlighted);
      screenIndex = at >= 0
        ? containing.find((i) => screens[i].some((p) => p.verse === index && at >= p.from && at < p.to)) ?? containing[0]
        // Between words: stay on the part being recited.
        : containing.includes(lastScreenRef.current) ? lastScreenRef.current : containing[0];
    }
  }
  if (screenIndex < 0) screenIndex = Math.min(lastScreenRef.current, Math.max(0, screens.length - 1));
  useEffect(() => { lastScreenRef.current = screenIndex; }, [screenIndex]);
  const screen = screens[screenIndex] ?? [];

  // --- Actions ---------------------------------------------------------------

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

  const toggleMute = useCallback(() => {
    if (volume > 0) { lastVolume.current = volume; setVolume(0); } else setVolume(lastVolume.current || 1);
  }, [volume, setVolume]);

  const enterFull = useCallback((auto = false) => {
    const stage = stageRef.current;
    if (!stage) return;
    autoFullRef.current = auto;
    if (document.fullscreenEnabled && stage.requestFullscreen) {
      stage.requestFullscreen().catch(() => setCovering(true));
    } else {
      setCovering(true);
    }
  }, []);

  const exitFull = useCallback(() => {
    autoFullRef.current = false;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    setCovering(false);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement || covering) exitFull();
    else enterFull();
  }, [covering, enterFull, exitFull]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // While the stage covers the page, the page behind it doesn't scroll and Esc closes it.
  useEffect(() => {
    if (!covering) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") exitFull(); };
    window.addEventListener("keydown", onKey);
    return () => { root.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [covering, exitFull]);

  // Turning a phone sideways while watching goes full screen; turning it back returns.
  useEffect(() => {
    const landscape = window.matchMedia("(orientation: landscape) and (pointer: coarse)");
    const onTurn = () => {
      if (landscape.matches) {
        const rect = stageRef.current?.getBoundingClientRect();
        const inView = !!rect && rect.bottom > 80 && rect.top < window.innerHeight - 80;
        if (inView && !document.fullscreenElement) enterFull(true);
      } else if (autoFullRef.current) {
        exitFull();
      }
    };
    landscape.addEventListener("change", onTurn);
    return () => landscape.removeEventListener("change", onTurn);
  }, [enterFull, exitFull]);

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
      else if (key === "m") { event.preventDefault(); toggleMute(); wake(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [play, step, toggleFullscreen, wake, toggleMute]);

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

  const reciterId = (started ? reciterFromAudioUrl(currentVerse?.audio?.url) : null) ?? getPreferredReciterId();
  const showBismillah = hasBismillah && screenIndex === 0;
  const cycleLoop = () => setLoopMode(loopMode === "NONE" ? "SURAH" : loopMode === "SURAH" ? "AYAH" : "NONE");
  const loopLabel = loopMode === "NONE" ? "Repeat surah" : loopMode === "SURAH" ? "Repeat verse" : "Stop repeating";
  const cycleRate = () => setPlaybackRate(RATES[(RATES.indexOf(playbackRate) + 1) % RATES.length] ?? 1);
  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const controlButton = "grid h-9 w-9 shrink-0 sm:h-10 sm:w-10 place-items-center rounded-full outline-none transition-colors hover:bg-[hsl(var(--paper-ink)/0.1)] focus-visible:ring-2 focus-visible:ring-[hsl(var(--paper-ink)/0.6)] disabled:opacity-40";

  return (
    <div className="watch-shell -mx-4 sm:mx-0" data-covering={covering || undefined}>
    {/* The video's colour spills softly around it, like ambient mode on a video site. */}
    <div className="watch-ambient" aria-hidden />
    <div
      ref={stageRef}
      className="watch-stage aspect-[4/5] select-none sm:aspect-video sm:rounded-2xl"
      data-idle={idle || undefined}
      data-full={isFull || undefined}
      data-covering={covering || undefined}
      role="region"
      aria-label={`${surah.name_simple}, watch`}
      onPointerMove={playing ? wake : undefined}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest(".watch-chrome")) return;
        if (!hasAudio) return;
        if (window.matchMedia("(hover: none)").matches && playing && idle) { wake(); return; }
        play();
      }}
      onDoubleClick={(event) => { if (!(event.target as HTMLElement).closest(".watch-chrome")) toggleFullscreen(); }}
    >
      {/* The verses. The measurer copies this box to find what fits. */}
      <div ref={areaRef} className="watch-area">
        <div ref={measureRef} className="watch-measure" aria-hidden>
          <p dir="rtl" lang="ar" className="watch-bismillah font-arabic">{BISMILLAH}</p>
          <p dir="rtl" lang="ar" className="watch-arabic font-arabic" />
        </div>
        <div key={screenIndex} className="watch-in flex flex-col items-center">
          {showBismillah && <p dir="rtl" lang="ar" className="watch-bismillah font-arabic">{BISMILLAH}</p>}
          <p dir="rtl" lang="ar" className="watch-arabic font-arabic">
            {screen.map((piece) => {
              const v = verses[piece.verse];
              const isCurrent = piece.verse === index;
              const words = (v.words ?? []).slice(piece.from, piece.to);
              return (
                <span key={`${piece.verse}-${piece.from}`} className="watch-verse" data-current={isCurrent || undefined}>
                  {words.length ? words.map((word, i) => (
                    <Fragment key={word.id}>
                      <QuranWord word={word} verseNumber={v.verse_number} script={script} showMeaning={false} showTransliteration={false} highlighted={isCurrent && highlighted === word.position} />
                      {words[i + 1]?.char_type_name === "pause" ? "" : " "}
                    </Fragment>
                  )) : v.text_uthmani}{" "}
                </span>
              );
            })}
          </p>
        </div>
      </div>

      {/* Start: dimmed behind the play button, like a video not yet started. */}
      {!started && hasAudio && (
        <div className="watch-chrome watch-cover absolute inset-0 grid place-items-center">
          <button
            type="button"
            onClick={(event) => { event.stopPropagation(); play(); }}
            aria-label={`Play ${surah.name_simple} from verse ${verse.verse_number}`}
            className="grid h-16 w-16 place-items-center rounded-full bg-[hsl(var(--paper-ink))] text-[hsl(var(--paper))] shadow-lg outline-none transition-transform hover:scale-105 focus-visible:ring-4 focus-visible:ring-[hsl(var(--paper-ink)/0.4)]"
          >
            <Play className="ml-1 h-7 w-7 fill-current" />
          </button>
        </div>
      )}

      {/* Title */}
      <div className="watch-chrome watch-top pointer-events-none absolute inset-x-0 top-0 px-5 pb-8 pt-4 text-left sm:px-6">
        <p className="text-[15px] font-semibold leading-tight">{surah.id}. {surah.name_simple}</p>
        <p className="mt-0.5 text-[13px] opacity-70">{getReciterShortName(reciterId)}, verse {verse.verse_number} of {total}</p>
      </div>

      {started && isLoading && (
        <Loader2 aria-label="Loading" className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 animate-spin opacity-70" />
      )}

      {/* Controls */}
      <div className="watch-chrome watch-bottom absolute inset-x-0 bottom-0 px-3 pb-2 pt-8 sm:px-4">
        <div className="group relative mx-1 flex h-4 items-center">
          <div className="h-1 w-full overflow-hidden rounded-full bg-[hsl(var(--paper-ink)/0.18)] transition-[height] group-hover:h-1.5">
            <div className="h-full rounded-full bg-[hsl(var(--paper-highlight))]" style={{ width: `${fraction * 100}%` }} />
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
        <div className="flex items-center gap-0.5 sm:gap-1">
          <button type="button" onClick={() => step(-1)} disabled={!started && index === 0} aria-label="Previous verse" title="Previous verse (←)" className={controlButton}>
            <SkipBack className="h-5 w-5 fill-current" />
          </button>
          <button type="button" onClick={play} disabled={!hasAudio} aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause (Space)" : "Play (Space)"} className={controlButton}>
            {playing ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-0.5 h-6 w-6 fill-current" />}
          </button>
          <button type="button" onClick={() => step(1)} disabled={!started && index === total - 1} aria-label="Next verse" title="Next verse (→)" className={controlButton}>
            <SkipForward className="h-5 w-5 fill-current" />
          </button>
          {/* Volume: phones use their own buttons. */}
          <div className="group/volume hidden items-center sm:flex [@media(pointer:coarse)]:hidden">
            <button type="button" onClick={toggleMute} aria-label={volume === 0 ? "Unmute" : "Mute"} title={volume === 0 ? "Unmute (M)" : "Mute (M)"} className={controlButton}>
              <VolumeIcon className="h-5 w-5" />
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              onChange={(event) => setVolume(Number(event.target.value) / 100)}
              aria-label="Volume"
              className="watch-volume w-0 opacity-0 transition-[width,opacity] duration-200 group-focus-within/volume:w-20 group-focus-within/volume:opacity-100 group-hover/volume:w-20 group-hover/volume:opacity-100"
            />
          </div>
          <span className="ml-1.5 whitespace-nowrap text-xs tabular-nums opacity-80 sm:ml-2 sm:text-[13px]">
            {started ? `${clock(surahCurrentTime)} / ${clock(surahDuration)}` : `Verse ${verse.verse_number} / ${total}`}
          </span>
          <span className="ml-auto" />
          <button type="button" onClick={cycleLoop} aria-label={loopLabel} title={loopLabel} aria-pressed={loopMode !== "NONE"} className={cn(controlButton, loopMode === "NONE" && "opacity-60")}>
            {loopMode === "AYAH" ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
          </button>
          <button type="button" onClick={cycleRate} aria-label={`Speed ${playbackRate}×. Change speed`} title="Playback speed" className={cn(controlButton, "w-auto min-w-9 px-1.5 text-[13px] font-semibold tabular-nums sm:min-w-10", playbackRate === 1 && "opacity-70")}>
            {playbackRate}×
          </button>
          {canPip && (
            <button type="button" onClick={isPipOpen ? closePip : openPip} aria-label="Picture in picture" title="Picture in picture" className={cn(controlButton, "hidden lg:grid")}>
              <PictureInPicture2 className="h-5 w-5" />
            </button>
          )}
          <button type="button" onClick={toggleFullscreen} aria-label={isFull ? "Exit full screen" : "Full screen"} title={isFull ? "Exit full screen (F)" : "Full screen (F)"} className={controlButton}>
            {isFull ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </div>
    </div>
  );
}
