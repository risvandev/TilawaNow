"use client";

import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import * as Slider from "@radix-ui/react-slider";
import {
  ChevronUp, Loader2, Maximize2, Pause, PictureInPicture2, Play, Repeat, Repeat1,
  SkipBack, SkipForward, Volume1, Volume2, VolumeX, X,
} from "lucide-react";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import ProgressBar from "@/components/player/ProgressBar";
import FullPlayer from "@/components/player/FullPlayer";
import { SurahCover } from "@/components/listen/SurahCover";
import { usePipPlayer } from "@/hooks/usePipPlayer";
import { reciterFromAudioUrl } from "@/lib/listen";
import { getReciterShortName } from "@/lib/quran-api";
import { cn } from "@/lib/utils";

// The AI chat fills the screen; the import page is a one-off flow.
const HIDDEN_PATHS = ["/ai", "/import"];
const RATES = [0.75, 1, 1.25, 1.5, 2];

const iconButton = "grid place-items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring";

export default function GlobalAudioPlayer() {
  const {
    currentVerseKey, currentSurah, currentVerse, isPlaying, isLoading, isPlayerVisible, isFullPlayerOpen,
    setFullPlayerOpen, togglePlay, playNext, playPrev, closePlayer, playbackRate, setPlaybackRate,
    loopMode, setLoopMode, volume, setVolume, isFocusMode, setFocusMode, surahCurrentTime, surahDuration, seekSurah,
  } = useAudioPlayer();
  const pathname = usePathname() ?? "/";
  const { openPip, closePip, isPipOpen } = usePipPlayer();
  const [volumeOpen, setVolumeOpen] = useState(false);
  const lastVolume = useRef(1);

  if (HIDDEN_PATHS.includes(pathname) || isFullPlayerOpen || !isPlayerVisible || !currentSurah || !currentVerseKey) {
    return <FullPlayer />;
  }

  const verseNumber = Number(currentVerseKey.split(":")[1]);
  const reciterId = reciterFromAudioUrl(currentVerse?.audio?.url);
  const position = verseNumber === 0 ? "Bismillah" : `verse ${verseNumber} of ${currentSurah.verses_count}`;
  const subtitle = reciterId
    ? `${getReciterShortName(reciterId)}, ${position}`
    : position.charAt(0).toUpperCase() + position.slice(1);
  const progress = surahDuration > 0 ? Math.min(100, (surahCurrentTime / surahDuration) * 100) : 0;
  const openFull = () => setFullPlayerOpen(true);

  const cycleLoop = () => setLoopMode(loopMode === "NONE" ? "SURAH" : loopMode === "SURAH" ? "AYAH" : "NONE");
  const loopLabel = loopMode === "NONE" ? "Repeat surah" : loopMode === "SURAH" ? "Repeat verse" : "Stop repeating";
  const cycleRate = () => setPlaybackRate(RATES[(RATES.indexOf(playbackRate) + 1) % RATES.length] ?? 1);
  const toggleMute = () => {
    if (volume > 0) { lastVolume.current = volume; setVolume(0); } else setVolume(lastVolume.current || 1);
  };
  const toggleFocus = () => {
    const next = !isFocusMode;
    setFocusMode(next);
    if (next && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    if (!next && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };

  const playButton = (size: "sm" | "lg") => (
    <button
      type="button"
      onClick={togglePlay}
      aria-label={isPlaying ? "Pause" : "Play"}
      className={cn(iconButton, "bg-foreground text-background", size === "lg" ? "h-11 w-11" : "h-10 w-10")}
    >
      {isLoading ? <Loader2 className="h-5 w-5 animate-spin" />
        : isPlaying ? <Pause className="h-5 w-5 fill-current" />
        : <Play className="ml-0.5 h-5 w-5 fill-current" />}
    </button>
  );

  const nowPlaying = (
    <button type="button" onClick={openFull} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Now playing ${currentSurah.name_simple}, ${subtitle}. Open full player`}>
      <SurahCover surah={currentSurah} size="sm" className="aspect-video h-9 shrink-0 rounded-md md:h-12" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-foreground">{currentSurah.name_simple}</span>
        <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>
      </span>
    </button>
  );

  return (
    <>
      <div
        role="region"
        aria-label="Player"
        className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-[101] border-t border-border bg-background md:bottom-0"
      >
        {/* Mobile: thin progress line, cover, title, play, next. */}
        <div className="md:hidden">
          <div className="h-0.5 bg-muted" aria-hidden>
            <div className="h-full bg-foreground transition-[width] duration-300" style={{ width: `${progress}%` }} />
          </div>
          <div className="flex h-[62px] items-center gap-1 pl-3 pr-1">
            {nowPlaying}
            {playButton("sm")}
            <button type="button" onClick={() => playNext()} aria-label="Next verse" className={cn(iconButton, "h-10 w-10 text-foreground hover:bg-muted")}>
              <SkipForward className="h-5 w-5 fill-current" />
            </button>
            <button type="button" onClick={closePlayer} aria-label="Close player" className={cn(iconButton, "h-10 w-10 text-muted-foreground hover:bg-muted")}>
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Desktop: three columns, like a music player bar. */}
        <div className="hidden h-[88px] grid-cols-[minmax(0,1fr)_minmax(0,560px)_minmax(0,1fr)] items-center gap-6 px-4 md:grid">
          <div className="flex min-w-0 items-center">{nowPlaying}</div>

          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-2">
              <button type="button" onClick={cycleLoop} aria-label={loopLabel} title={loopLabel} aria-pressed={loopMode !== "NONE"} className={cn(iconButton, "h-9 w-9 hover:bg-muted", loopMode !== "NONE" ? "text-foreground" : "text-muted-foreground")}>
                {loopMode === "AYAH" ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
              </button>
              <button type="button" onClick={playPrev} aria-label="Previous verse" className={cn(iconButton, "h-10 w-10 text-foreground hover:bg-muted")}>
                <SkipBack className="h-5 w-5 fill-current" />
              </button>
              {playButton("lg")}
              <button type="button" onClick={() => playNext()} aria-label="Next verse" className={cn(iconButton, "h-10 w-10 text-foreground hover:bg-muted")}>
                <SkipForward className="h-5 w-5 fill-current" />
              </button>
              <button type="button" onClick={cycleRate} aria-label={`Speed ${playbackRate}×. Change speed`} title="Playback speed" className={cn(iconButton, "h-9 min-w-9 px-1 text-xs font-semibold tabular-nums hover:bg-muted", playbackRate !== 1 ? "text-foreground" : "text-muted-foreground")}>
                {playbackRate}×
              </button>
            </div>
            <ProgressBar currentTime={surahCurrentTime} duration={surahDuration} onSeek={seekSurah} className="w-full" />
          </div>

          <div className="flex items-center justify-end gap-1">
            <Popover open={volumeOpen} onOpenChange={setVolumeOpen}>
              <PopoverTrigger asChild>
                <button type="button" aria-label="Volume" className={cn(iconButton, "h-9 w-9 text-muted-foreground hover:bg-muted hover:text-foreground")} onDoubleClick={toggleMute}>
                  {volume === 0 ? <VolumeX className="h-4 w-4" /> : volume < 0.5 ? <Volume1 className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </PopoverTrigger>
              <PopoverContent side="top" align="center" className="z-[110] w-12 p-3">
                <div className="flex h-28 justify-center">
                  <Slider.Root className="relative flex h-full w-4 touch-none select-none flex-col items-center" value={[volume * 100]} max={100} step={1} orientation="vertical" onValueChange={(v) => setVolume(v[0] / 100)} aria-label="Volume">
                    <Slider.Track className="relative w-1.5 grow rounded-full bg-muted">
                      <Slider.Range className="absolute bottom-0 w-full rounded-full bg-foreground" />
                    </Slider.Track>
                    <Slider.Thumb className="block h-3 w-3 rounded-full bg-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                  </Slider.Root>
                </div>
              </PopoverContent>
            </Popover>
            <button type="button" onClick={isPipOpen ? closePip : openPip} aria-label="Picture in picture" title="Picture in picture" aria-pressed={isPipOpen} className={cn(iconButton, "hidden h-9 w-9 hover:bg-muted lg:grid", isPipOpen ? "text-foreground" : "text-muted-foreground")}>
              <PictureInPicture2 className="h-4 w-4" />
            </button>
            <button type="button" onClick={toggleFocus} aria-label="Focus mode" title="Focus mode" aria-pressed={isFocusMode} className={cn(iconButton, "hidden h-9 w-9 hover:bg-muted lg:grid", isFocusMode ? "text-foreground" : "text-muted-foreground")}>
              <Maximize2 className="h-4 w-4" />
            </button>
            <button type="button" onClick={openFull} aria-label="Open full player" title="Full player" className={cn(iconButton, "h-9 w-9 text-muted-foreground hover:bg-muted hover:text-foreground")}>
              <ChevronUp className="h-5 w-5" />
            </button>
            <button type="button" onClick={closePlayer} aria-label="Close player" title="Close player" className={cn(iconButton, "h-9 w-9 text-muted-foreground hover:bg-muted hover:text-foreground")}>
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <FullPlayer />
    </>
  );
}
