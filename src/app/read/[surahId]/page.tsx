"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Virtuoso, type VirtuosoHandle } from "react-virtuoso";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Info,
  Languages,
  ListPlus,
  MonitorPlay,
  Minus,
  MoreVertical,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Rows3,
  Share2,
  Sparkles,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MushafPage, preloadPageFonts } from "@/components/MushafPage";
import { DownloadSurahButton } from "@/components/offline/DownloadSurahButton";
import { ScrollButtons } from "@/components/ScrollButtons";
import { VerseTafsirModal } from "@/components/VerseTafsirModal";
import { SurahCover } from "@/components/listen/SurahCover";
import { WordTooltip, playWordAudio } from "@/components/reader/QuranWord";
import { VerseItem, plainTranslation, type VerseActions } from "@/components/reader/VerseItem";
import { WatchView } from "@/components/reader/WatchView";
import { UpNextPanel } from "@/components/player/UpNextPanel";
import { watchPath } from "@/lib/watch-state";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { useAICompanion } from "@/contexts/AICompanionContext";
import { useBookmarks } from "@/contexts/BookmarksContext";
import { useDownloads } from "@/contexts/DownloadsContext";
import { useReadingTracker } from "@/contexts/ReadingTrackerContext";
import { usePrefetch } from "@/hooks/use-prefetch";
import { useLastRead, usePriorityAudios, useSurahs, useVerseAudios, useVerses } from "@/hooks/use-quran-queries";
import { groupMushafPages } from "@/lib/mushaf-layout";
import { getPreferredReciterId, getTranslationsByLanguage, reciterFromAudioUrl, type Verse } from "@/lib/quran-api";
import { shareLink, shareRecitation } from "@/lib/share";
import { openSaveDialog } from "@/components/listen/SaveToPlaylistDialog";
import { cn } from "@/lib/utils";

type Mode = "verses" | "mushaf" | "watch";
type LoopMode = "NONE" | "AYAH" | "SURAH";
type AudioInfo = { url: string; segments?: unknown };

const TEXT_SIZES = [0.85, 1, 1.15, 1.3, 1.5];
// The top bar (56px) and the reader bar (52px) cover the top of the page.
const STICKY_OFFSET = -116;

function readPref(key: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  return localStorage.getItem(key) ?? fallback;
}

function pageOf(verse: Verse) {
  return verse.words?.[0]?.v2_page || verse.words?.[0]?.page_number || verse.page_number;
}

const SurahReader = ({ surahId }: { surahId: number }) => {
  const { prefetchSurahData } = usePrefetch();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  // Display preferences, kept on this device.
  const [translationId] = useState(() => readPref("quranTranslation", "20"));
  const [wbwLanguage] = useState(() => readPref("wbwLanguage", "en"));
  const [quranScript] = useState(() => readPref("quranScript", "text_uthmani"));
  const [tafsirId] = useState(() => readPref("tafsirId", "169"));
  const [showTransliteration] = useState(() => readPref("showTransliteration", "true") !== "false");
  const [textSize, setTextSize] = useState(() => Math.min(TEXT_SIZES.length - 1, Math.max(0, Number(readPref("readerTextSize", "1")) || 0)));
  const [showTranslation, setShowTranslation] = useState(() => readPref("readerShowTranslation", "true") !== "false");
  const [showMeaning, setShowMeaning] = useState(() => readPref("readerWordMeanings", "true") !== "false");
  const [spread, setSpread] = useState(() => readPref("readerSpread", "true") !== "false");
  const savePref = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage full or blocked */ } };

  const modeParam = searchParams.get("mode");
  const [savedMode] = useState(() => readPref("readerMode", "verses"));
  const mode: Mode = modeParam === "reading" || modeParam === "mushaf" ? "mushaf"
    : modeParam === "watch" ? "watch"
    : modeParam === "translation" || modeParam === "verses" ? "verses"
    : savedMode === "mushaf" || savedMode === "watch" ? savedMode : "verses";
  const isMushaf = mode === "mushaf";
  const isWatch = mode === "watch";
  // The verse the Watch view shows before this surah is playing.
  const [watchKey, setWatchKey] = useState<string | null>(null);
  const ayahParam = searchParams.get("verse") || searchParams.get("ayah");
  const playParam = searchParams.get("play");

  const setMode = useCallback((next: Mode) => {
    savePref("readerMode", next);
    const params = new URLSearchParams(searchParams.toString());
    params.set("mode", next);
    params.delete("verse");
    params.delete("ayah");
    params.delete("play");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    window.scrollTo({ top: 0 });
  }, [searchParams, pathname, router]);

  const { isOnline } = useDownloads();
  const chapters = useSurahs();
  const surah = chapters.data?.find((chapter) => chapter.id === surahId);
  const nextSurah = chapters.data?.find((chapter) => chapter.id === surahId + 1);
  const prevSurah = chapters.data?.find((chapter) => chapter.id === surahId - 1);
  const lastRead = useLastRead();
  const { data: priorityAudios } = usePriorityAudios(surahId);
  const { data: versesData, isLoading: isVersesLoading, refetch: refetchVerses } = useVerses(surahId, parseInt(translationId), quranScript, wbwLanguage);
  const verses = useMemo(() => versesData?.verses ?? [], [versesData]);
  const { data: verseAudios = new Map() } = useVerseAudios(surahId);
  const loading = isVersesLoading || chapters.isLoading;

  const audios = useMemo(() => {
    const map = new Map<string, AudioInfo>(verseAudios as Map<string, AudioInfo>);
    priorityAudios?.forEach((value: AudioInfo, key: string) => map.set(key, value));
    return map;
  }, [verseAudios, priorityAudios]);

  const pages = useMemo(() => groupMushafPages(verses), [verses]);

  const {
    preheatAudio, currentVerseKey, currentWordPosition, isPlaying, togglePlay, playSurah,
    playVerse, currentSurah: activeSurah, currentVerse: activeVerse, isLoading, loopMode, setLoopMode, isPlayerVisible,
  } = useAudioPlayer();
  const { updateReadingHistory, isMarked, toggleMark } = useBookmarks();
  const { updateCurrentContext } = useAICompanion();
  const { logSignal } = useReadingTracker();

  const [tafsir, setTafsir] = useState({ isOpen: false, verseKey: "", verseTextUthmani: "" });
  const versesRef = useRef<VirtuosoHandle>(null);
  const visibleAyahsRef = useRef<Set<number>>(new Set());
  const lastInteractionRef = useRef(Date.now());
  const [isAutoScrollEnabled, setIsAutoScrollEnabled] = useState(true);
  const programmaticScrollRef = useRef(false);

  const isThisSurah = activeSurah?.id === surahId;
  const translationName = useMemo(
    () => Object.values(getTranslationsByLanguage()).flat().find((t) => t.id.toString() === translationId)?.name ?? "Saheeh International",
    [translationId],
  );

  // --- Playback ----------------------------------------------------------

  const withAudio = useCallback((verse: Verse): Verse => {
    const info = audios.get(verse.verse_key);
    return { ...verse, audio: { url: info?.url || verse.audio?.url || "", segments: info?.segments as never } };
  }, [audios]);

  const playFrom = useCallback((verseKey?: string) => {
    if (!surah || !verses.length) return;
    playSurah(surah, verses.map(withAudio), verseKey);
  }, [surah, verses, withAudio, playSurah]);

  // Preload the first verses, or the verse reading stopped at, so Play starts at once.
  useEffect(() => {
    // Never while any surah is in the player: it would load over what is
    // playing, or over the next surah the queue is starting.
    // Nor when the page was opened to start playing (?play=true): it would race it.
    if (isVersesLoading || !verses.length || !audios.size || isPlaying || activeSurah || playParam === "true") return;
    const resume = lastRead?.last_read_surah === surahId ? verses.findIndex((v) => v.verse_number === lastRead.last_read_ayah) : -1;
    const start = Math.max(0, resume);
    const first = verses[start];
    if (first && audios.get(first.verse_key)) preheatAudio(withAudio(first), "ACTIVE");
    const second = verses[start + 1];
    if (second && audios.get(second.verse_key)) preheatAudio(withAudio(second), "INACTIVE");
  }, [isVersesLoading, verses, audios, isPlaying, lastRead, surahId, activeSurah, playParam, preheatAudio, withAudio]);

  // Like a video site: when this surah ends and the next one starts (autoplay
  // or the queue), Watch moves on to it.
  const wasPlayingHereRef = useRef(false);
  useEffect(() => {
    if (activeSurah?.id === surahId) { wasPlayingHereRef.current = true; return; }
    if (isWatch && wasPlayingHereRef.current && activeSurah && isPlaying) {
      wasPlayingHereRef.current = false;
      router.push(watchPath(activeSurah.id));
    }
  }, [activeSurah, surahId, isWatch, isPlaying, router]);

  // --- Verse actions (stable, so rows don't re-render when playback moves) --

  const latest = useRef({ playFrom, withAudio, surah, isMarked, loopMode, currentVerseKey, quranScript, toggleMark, setLoopMode, playVerse, logSignal });
  latest.current = { playFrom, withAudio, surah, isMarked, loopMode, currentVerseKey, quranScript, toggleMark, setLoopMode, playVerse, logSignal };

  const actions = useMemo<VerseActions>(() => ({
    onPlayFrom: (verse) => latest.current.playFrom(verse.verse_key),
    onPlayKey: (verseKey) => latest.current.playFrom(verseKey),
    onPlayOnly: (verse) => {
      const { surah: s, setLoopMode: setLoop, playVerse: play, withAudio: wa } = latest.current;
      if (!s) return;
      setLoop("NONE");
      play(wa(verse), s);
    },
    onRepeat: (verse) => {
      const { surah: s, loopMode: loop, currentVerseKey: current, setLoopMode: setLoop, playVerse: play, withAudio: wa } = latest.current;
      if (!s) return;
      if (loop === "AYAH" && current === verse.verse_key) { setLoop("NONE"); return; }
      if (current !== verse.verse_key) play(wa(verse), s);
      setLoop("AYAH");
    },
    onTogglePlay: () => togglePlay(),
    onToggleMark: (verse) => { void latest.current.toggleMark(surahId, verse.verse_number, "ayah"); },
    onCopy: (verse) => {
      const { quranScript: script, surah: s, logSignal: log } = latest.current;
      const words = (verse.words ?? []).filter((w) => w.char_type_name !== "end");
      const arabic = words.length
        ? words.map((w, i) => (((w as unknown as Record<string, string>)[script] || w.text_uthmani || "").replace(/<[^>]*>/g, "").trim()) + (words[i + 1]?.char_type_name === "pause" ? "" : " ")).join("").trim()
        : verse.text_uthmani;
      const translation = plainTranslation(verse);
      const text = [arabic, translation, `${s?.name_simple ?? "Surah"} ${verse.verse_key}`].filter(Boolean).join("\n\n");
      navigator.clipboard.writeText(text).then(() => toast.success("Verse copied"), () => toast.error("Couldn’t copy the verse"));
      log(surahId, verse.verse_number, "interaction");
    },
    onShare: (verse) => { void shareLink(`${latest.current.surah?.name_simple ?? "Surah"} ${verse.verse_key}`, `/read/${surahId}?verse=${verse.verse_number}`); },
    onTafsir: (verse) => setTafsir({ isOpen: true, verseKey: verse.verse_key, verseTextUthmani: verse.text_uthmani }),
  }), [surahId, togglePlay]);

  // --- Reading progress -------------------------------------------------

  const lastLoggedRef = useRef<string | null>(null);
  const logVerseReading = useCallback((verseKey: string) => {
    if (lastLoggedRef.current === verseKey) return;
    lastLoggedRef.current = verseKey;
    updateReadingHistory(surahId, verseKey);
    const ayah = parseInt(verseKey.split(":")[1]);
    if (!isNaN(ayah)) updateCurrentContext(surahId, ayah, verseKey);
  }, [surahId, updateReadingHistory, updateCurrentContext]);

  useEffect(() => {
    if (loading || !surah) return;
    logVerseReading(`${surahId}:${ayahParam && Number(ayahParam) > 0 ? Number(ayahParam) : 1}`);
    if (surahId < 114) prefetchSurahData(surahId + 1, parseInt(translationId), quranScript);
    // Once per surah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahId, loading, !!surah]);

  // Count a verse as read after it has been on screen long enough to read it.
  useEffect(() => {
    const touch = () => { lastInteractionRef.current = Date.now(); };
    const events = ["scroll", "touchstart", "mousemove", "keydown"] as const;
    events.forEach((name) => window.addEventListener(name, touch, { passive: true }));
    return () => events.forEach((name) => window.removeEventListener(name, touch));
  }, []);

  useEffect(() => {
    if (loading) return;
    const byNumber = new Map(verses.map((v) => [v.verse_number, v]));
    const required = (ayah: number) => {
      const words = byNumber.get(ayah)?.words?.filter((w) => w.char_type_name !== "end").length ?? 10;
      return Math.max(2000, (words / 150) * 60_000);
    };
    const heartbeat = setInterval(() => {
      if (isPlaying || Date.now() - lastInteractionRef.current > 60_000) return;
      visibleAyahsRef.current.forEach((ayah) => logSignal(surahId, ayah, "visibility", required(ayah)));
    }, 1500);
    return () => clearInterval(heartbeat);
  }, [surahId, loading, logSignal, isPlaying, verses]);

  const handleRangeChanged = useCallback(({ startIndex, endIndex }: { startIndex: number; endIndex: number }) => {
    const visible = visibleAyahsRef.current;
    visible.clear();
    for (let i = startIndex; i <= endIndex; i++) if (verses[i]) visible.add(verses[i].verse_number);
  }, [verses]);

  // --- Scrolling --------------------------------------------------------

  const scrollToVerse = useCallback((verseKey: string, behavior: "auto" | "smooth" = "auto") => {
    const index = verses.findIndex((v) => v.verse_key === verseKey);
    if (index < 0) return;
    if (isWatch) { setWatchKey(verseKey); return; }
    programmaticScrollRef.current = true;
    if (isMushaf) {
      const page = pageOf(verses[index]);
      const jump = (how: ScrollBehavior) => {
        const element = document.getElementById(`mushaf-page-${page}`);
        if (element) window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY + STICKY_OFFSET + 8, behavior: how });
      };
      jump(behavior);
      // Pages above may change height once drawn; settle on the page again.
      if (behavior === "auto") setTimeout(() => jump("auto"), 350);
    } else {
      versesRef.current?.scrollToIndex({ index, align: "start", offset: STICKY_OFFSET, behavior });
      // The list places the verse from heights it measured earlier, which go
      // stale when the text size changes. Once the verse is drawn, line it up
      // under the bar again; heights above it may still settle, so check twice.
      const settle = (left: number) => {
        const element = document.getElementById(`verse-${verseKey}`);
        const off = element ? element.getBoundingClientRect().top + STICKY_OFFSET : 0;
        if (element && Math.abs(off) > 4) window.scrollBy({ top: off, behavior: "auto" });
        if (left > 0) setTimeout(() => settle(left - 1), 150);
      };
      setTimeout(() => settle(2), behavior === "smooth" ? 700 : 120);
    }
    setTimeout(() => { programmaticScrollRef.current = false; }, behavior === "smooth" ? 1300 : 800);
  }, [verses, isMushaf, isWatch]);

  // Pause following the recitation while the reader scrolls by hand.
  useEffect(() => {
    let resume: ReturnType<typeof setTimeout> | undefined;
    const onUserScroll = () => {
      if (programmaticScrollRef.current) return;
      setIsAutoScrollEnabled(false);
      clearTimeout(resume);
      resume = setTimeout(() => setIsAutoScrollEnabled(true), 4000);
    };
    window.addEventListener("wheel", onUserScroll, { passive: true });
    window.addEventListener("touchmove", onUserScroll, { passive: true });
    return () => {
      window.removeEventListener("wheel", onUserScroll);
      window.removeEventListener("touchmove", onUserScroll);
      clearTimeout(resume);
    };
  }, []);

  // Follow the verse being recited.
  const lastFollowedRef = useRef<string | null>(null);
  useEffect(() => {
    if (loading || !currentVerseKey?.startsWith(`${surahId}:`)) return;
    if (isPlaying && isAutoScrollEnabled && lastFollowedRef.current !== currentVerseKey) {
      lastFollowedRef.current = currentVerseKey;
      if (isMushaf) {
        const verse = verses.find((v) => v.verse_key === currentVerseKey);
        const previous = verses.find((v) => v.verse_key === `${surahId}:${Number(currentVerseKey.split(":")[1]) - 1}`);
        // Turn the page only when the recitation reaches a new one.
        if (verse && (!previous || pageOf(previous) !== pageOf(verse))) scrollToVerse(currentVerseKey, "smooth");
      } else {
        scrollToVerse(currentVerseKey, "smooth");
      }
    }
    logVerseReading(currentVerseKey);
    const ayah = parseInt(currentVerseKey.split(":")[1]);
    if (!isNaN(ayah)) logSignal(surahId, ayah, "interaction");
  }, [currentVerseKey, surahId, loading, isPlaying, isAutoScrollEnabled, isMushaf, verses, scrollToVerse, logVerseReading, logSignal]);

  // The player's "Go to verse" button.
  useEffect(() => {
    const onScrollToAyah = (event: Event) => {
      const verseKey = (event as CustomEvent<{ verseKey?: string }>).detail?.verseKey;
      if (!verseKey) return;
      setIsAutoScrollEnabled(true);
      scrollToVerse(verseKey, "smooth");
    };
    window.addEventListener("scroll-to-ayah", onScrollToAyah);
    return () => window.removeEventListener("scroll-to-ayah", onScrollToAyah);
  }, [scrollToVerse]);

  // Open at ?verse=N, and start playing with ?play=true.
  const openedAtRef = useRef<string | null>(null);
  useEffect(() => {
    if (loading || !verses.length || !ayahParam) return;
    // To start playing, wait until the recitation's audio is known.
    if (playParam === "true" && !audios.size) return;
    const verseKey = `${surahId}:${parseInt(ayahParam)}`;
    if (openedAtRef.current === `${mode}|${verseKey}`) return;
    // Mark it opened only once the timer runs: if the page re-renders first,
    // this effect is cleaned up and must get another go, or Play never starts.
    const timer = setTimeout(() => {
      openedAtRef.current = `${mode}|${verseKey}`;
      scrollToVerse(verseKey);
      if (playParam === "true") playFrom(verseKey);
    }, 60);
    return () => clearTimeout(timer);
  }, [loading, verses, ayahParam, surahId, mode, playParam, audios.size, scrollToVerse, playFrom]);

  // Fetch this surah's page fonts in the background, starting where reading begins.
  useEffect(() => {
    if (!isMushaf || !pages.length || quranScript !== "text_uthmani") return;
    const startVerse = verses.find((v) => v.verse_number === Number(ayahParam)) ?? verses[0];
    const start = Math.max(0, pages.findIndex(({ page }) => page === pageOf(startVerse)));
    const order = [...pages.slice(start), ...pages.slice(0, start).reverse()].map(({ page }) => page);
    preloadPageFonts(order);
    // Once per surah and view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMushaf, pages]);

  // --- Rendering --------------------------------------------------------

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10 md:px-6" aria-busy="true" aria-label="Loading">
        <div className="mx-auto h-16 w-56 animate-pulse rounded-xl bg-muted" />
        <div className="mx-auto mt-4 h-6 w-40 animate-pulse rounded bg-muted" />
        <div className="mt-14 space-y-10">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3">
              <div className="ml-auto h-8 w-4/5 animate-pulse rounded bg-muted" />
              <div className="h-4 w-3/5 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (chapters.isError || (surah && !verses.length)) {
    return (
      <div role="alert" className="mx-auto max-w-md px-6 py-24 text-center">
        <p className="text-lg font-semibold text-foreground">{isOnline ? "Couldn’t load this surah" : "This surah isn’t downloaded"}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {isOnline ? "Check your connection and try again." : "You’re offline. Open a surah you’ve downloaded, or connect and try again."}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={() => (chapters.isError ? void chapters.refetch() : void refetchVerses())} className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background">
            <RotateCw className="h-4 w-4" />Try again
          </button>
          <Link href="/downloads" className="inline-flex h-10 items-center rounded-full bg-muted px-5 text-sm font-medium">Your downloads</Link>
        </div>
      </div>
    );
  }

  if (!surah) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <p className="text-lg font-semibold text-foreground">There’s no surah {surahId || ""}</p>
        <p className="mt-2 text-sm text-muted-foreground">The Quran has 114 surahs.</p>
        <Link href="/read" className="mt-6 inline-flex h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background">All surahs</Link>
      </div>
    );
  }

  const meccan = surah.revelation_place.toLowerCase().startsWith("mak");
  const [firstPage, lastPage] = surah.pages ?? [];
  const playLabel = isThisSurah ? (isPlaying ? "Pause" : "Resume") : "Listen";
  const onMainPlay = () => (isThisSurah ? togglePlay() : playFrom());
  const hasAudio = audios.size > 0;
  const showBismillah = surah.id !== 1 && surah.id !== 9;
  const scale = TEXT_SIZES[textSize];
  // In Watch, choosing a verse while this surah plays moves the recitation there.
  const goToVerse = (verseKey: string) => (isWatch && isThisSurah ? playFrom(verseKey) : scrollToVerse(verseKey));
  const modeQuery = mode === "verses" ? "" : `?mode=${mode}`;
  // In Watch, choosing the next or previous surah plays it, as on a video site.
  const surahLink = (id: number) => (isWatch ? `/read/${id}?mode=watch&verse=1&play=true` : `/read/${id}${modeQuery}`);

  const changeTextSize = (delta: number) => {
    const next = Math.min(TEXT_SIZES.length - 1, Math.max(0, textSize + delta));
    setTextSize(next);
    savePref("readerTextSize", String(next));
  };

  const pillButton = "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 md:px-6" style={{ "--reader-scale": scale } as React.CSSProperties}>
      {/* Reader bar */}
      <div className="sticky top-14 z-30 -mx-4 border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/85 md:-mx-6 md:px-6">
        <div className="mx-auto flex h-[52px] max-w-3xl items-center gap-1 sm:gap-2">
          <Link href="/read" aria-label="All surahs" title="All surahs" className="grid h-9 w-9 shrink-0 place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <p className="hidden min-w-0 truncate text-sm font-semibold text-foreground lg:block">
            <span className="mr-1.5 tabular-nums text-muted-foreground">{surah.id}</span>{surah.name_simple}
          </p>

          <div role="tablist" aria-label="View" className="mx-auto flex min-w-0 rounded-full bg-muted p-1 sm:shrink-0 lg:mx-0 lg:ml-auto">
            {([["verses", "Verse by verse", "Verses", Rows3], ["mushaf", "Mushaf", "Mushaf", BookOpen], ["watch", "Watch", "Watch", MonitorPlay]] as const).map(([value, label, short, Icon]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={mode === value}
                onClick={() => mode !== value && setMode(value)}
                className={cn(
                  "inline-flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring min-[380px]:px-2.5 sm:px-3 sm:text-sm",
                  mode === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="hidden h-4 w-4 sm:block" aria-hidden /><span className="truncate sm:hidden">{short}</span><span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          <label className="relative hidden shrink-0 md:block">
            <span className="sr-only">Go to verse</span>
            <select
              value=""
              onChange={(e) => { if (e.target.value) goToVerse(`${surahId}:${e.target.value}`); }}
              className="h-9 appearance-none rounded-full bg-muted pl-3 pr-8 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Go to verse</option>
              {verses.map((v) => <option key={v.verse_number} value={v.verse_number}>Verse {v.verse_number}</option>)}
            </select>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs" aria-hidden>▾</span>
          </label>

          {/* Hidden on the narrowest phones, where the page's own play button sits just below. */}
          {hasAudio && (
            <button type="button" onClick={onMainPlay} aria-label={`${playLabel} ${surah.name_simple}`} title={playLabel} className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-foreground text-background outline-none focus-visible:ring-2 focus-visible:ring-ring min-[360px]:grid">
              {isThisSurah && isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
            </button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Reading options" className="grid h-9 w-9 shrink-0 place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <MoreVertical className="h-5 w-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              {mode === "verses" && (
                <>
                  <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm">
                    <span>Text size</span>
                    <span className="flex items-center gap-1">
                      <button type="button" onClick={() => changeTextSize(-1)} disabled={textSize === 0} aria-label="Smaller text" className="grid h-8 w-8 place-items-center rounded-full bg-muted disabled:opacity-40"><Minus className="h-4 w-4" /></button>
                      <span className="w-11 text-center tabular-nums text-muted-foreground">{Math.round(scale * 100)}%</span>
                      <button type="button" onClick={() => changeTextSize(1)} disabled={textSize === TEXT_SIZES.length - 1} aria-label="Larger text" className="grid h-8 w-8 place-items-center rounded-full bg-muted disabled:opacity-40"><Plus className="h-4 w-4" /></button>
                    </span>
                  </div>
                </>
              )}
              {mode === "verses" && (
                <DropdownMenuCheckboxItem checked={showTranslation} onCheckedChange={(on) => { setShowTranslation(on); savePref("readerShowTranslation", String(on)); }} onSelect={(e) => e.preventDefault()}>
                  Show translation
                </DropdownMenuCheckboxItem>
              )}
              {mode === "verses" && (
                <>
                  <DropdownMenuCheckboxItem checked={showMeaning} onCheckedChange={(on) => { setShowMeaning(on); savePref("readerWordMeanings", String(on)); }} onSelect={(e) => e.preventDefault()}>
                    Word meanings on hover
                  </DropdownMenuCheckboxItem>
                </>
              )}
              {mode === "verses" && <DropdownMenuSeparator />}
              {isMushaf && (
                <>
                  <DropdownMenuCheckboxItem checked={spread} onCheckedChange={(on) => { setSpread(on); savePref("readerSpread", String(on)); }} onSelect={(e) => e.preventDefault()}>
                    Two pages side by side
                  </DropdownMenuCheckboxItem>
                  <p className="px-2 pb-1.5 text-xs text-muted-foreground">On wide screens, like an open book.</p>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuLabel className="font-normal text-muted-foreground">Translation: {translationName}</DropdownMenuLabel>
              <DropdownMenuItem asChild className="gap-3"><Link href="/settings"><Languages className="h-4 w-4" />Change translation or script</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="gap-3"><Link href={`/info/${surahId}`}><Info className="h-4 w-4" />About this surah</Link></DropdownMenuItem>
              <DropdownMenuItem asChild className="gap-3"><Link href={`/explained/${surahId}`}><Sparkles className="h-4 w-4" />Surah explained</Link></DropdownMenuItem>
              {isThisSurah && hasAudio && (
                <DropdownMenuItem onSelect={() => playFrom()} className="gap-3"><RotateCcw className="h-4 w-4" />Listen from the start</DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              {prevSurah && <DropdownMenuItem asChild className="gap-3"><Link href={`/read/${prevSurah.id}`}><ChevronLeft className="h-4 w-4" />Previous: {prevSurah.name_simple}</Link></DropdownMenuItem>}
              {nextSurah && <DropdownMenuItem asChild className="gap-3"><Link href={`/read/${nextSurah.id}`}><ChevronRight className="h-4 w-4" />Next: {nextSurah.name_simple}</Link></DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className={cn("mx-auto", isMushaf ? "max-w-[1240px]" : isWatch ? "max-w-5xl" : "max-w-3xl")}>
        {isWatch && (
          <div className="pt-0 sm:pt-6">
            <WatchView
              surah={surah}
              verses={verses}
              script={quranScript}
              hasAudio={hasAudio}
              selectedKey={watchKey}
              onSelect={setWatchKey}
              onPlayFrom={playFrom}
            />
          </div>
        )}

        {/* Surah heading; in Watch it sits under the stage, like a video's title. */}
        <header className={cn(isWatch ? "relative pb-2 pt-4 text-left" : "pb-4 pt-8 text-center md:pt-12")}>
          {!isWatch && <p dir="rtl" lang="ar" aria-hidden className="font-calligraphy text-6xl leading-[1.6] text-foreground md:text-7xl">{surah.name_arabic}</p>}
          <h1 className={cn("font-bold tracking-tight text-foreground", isWatch ? "text-xl md:text-2xl" : "mt-3 text-2xl md:text-3xl")}>{surah.name_simple}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {surah.translated_name.name}, {surah.verses_count} verses, revealed in {meccan ? "Makkah" : "Madinah"}
            {firstPage ? <>, <span className="whitespace-nowrap">{firstPage === lastPage ? `page ${firstPage}` : `pages ${firstPage}–${lastPage}`}</span></> : null}
          </p>
          <div className={cn("flex flex-wrap items-center gap-2", isWatch ? "mt-3 justify-start" : "mt-5 justify-center")}>
            {hasAudio && !isWatch && (
              <button type="button" onClick={onMainPlay} className={cn(pillButton, "bg-foreground text-background")}>
                {isThisSurah && isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}{playLabel}
              </button>
            )}
            {isWatch && (() => {
              const reciterId = (isThisSurah ? reciterFromAudioUrl(activeVerse?.audio?.url) : null) ?? getPreferredReciterId();
              const verseNumber = isThisSurah && currentVerseKey ? Number(currentVerseKey.split(":")[1]) : undefined;
              return (
                <>
                  <button type="button" onClick={() => openSaveDialog({ surahId, reciterId, surahName: surah.name_simple })} className={cn(pillButton, "bg-muted hover:bg-muted/70")}>
                    <ListPlus className="h-4 w-4" />Save
                  </button>
                  <button type="button" onClick={() => void shareRecitation(surah.name_simple, surahId, reciterId, verseNumber)} className={cn(pillButton, "bg-muted hover:bg-muted/70")}>
                    <Share2 className="h-4 w-4" />Share
                  </button>
                </>
              );
            })()}
            <DownloadSurahButton surahId={surahId} surahName={surah.name_simple} className="h-9 border-0 bg-muted px-4 text-sm font-medium hover:bg-muted/70 [&_span]:text-sm" />
            <Link href={`/info/${surahId}`} className={cn(pillButton, "bg-muted hover:bg-muted/70")}><Info className="h-4 w-4" />About</Link>
            <label className="relative md:hidden">
              <span className="sr-only">Go to verse</span>
              <select
                value=""
                onChange={(e) => { if (e.target.value) goToVerse(`${surahId}:${e.target.value}`); }}
                className="h-9 appearance-none rounded-full bg-muted pl-4 pr-8 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Go to verse</option>
                {verses.map((v) => <option key={v.verse_number} value={v.verse_number}>Verse {v.verse_number}</option>)}
              </select>
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs" aria-hidden>▾</span>
            </label>
          </div>
        </header>

        {showBismillah && mode === "verses" && (
          <p dir="rtl" lang="ar" className="py-6 text-center font-arabic text-3xl text-foreground/90 md:text-4xl">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>
        )}

        {isWatch ? null : isMushaf ? (
          <div key="mushaf" className="mushaf-book pb-2 pt-4" data-spread={spread && pages.length > 1}>
            <div className="mushaf-pages" dir="rtl">
            {pages.map((page) => (
              <MushafPage
                key={page.page}
                surah={surah}
                data={page}
                script={quranScript}
                currentVerseKey={currentVerseKey}
                currentWordPosition={currentWordPosition}
                onWord={playWordAudio}
                onVerse={actions.onPlayKey}
              />
            ))}
            </div>
          </div>
        ) : (
          <Virtuoso
            key="verses"
            ref={versesRef}
            useWindowScroll
            data={verses}
            computeItemKey={(_, verse) => verse.id}
            increaseViewportBy={{ top: 400, bottom: 800 }}
            defaultItemHeight={showTranslation ? 260 : 170}
            rangeChanged={handleRangeChanged}
            itemContent={(_, verse) => {
              const current = currentVerseKey === verse.verse_key;
              return (
                <div className="border-b border-border/60">
                  <VerseItem
                    verse={verse}
                    script={quranScript}
                    showMeaning={showMeaning}
                    showTransliteration={showTransliteration}
                    showTranslation={showTranslation}
                    isCurrent={current}
                    isPlaying={isPlaying}
                    isLoading={isLoading}
                    highlightedWord={current ? currentWordPosition : null}
                    marked={isMarked(surahId, verse.verse_number, "ayah")}
                    repeating={current && loopMode === "AYAH"}
                    hasAudio={hasAudio}
                    centered={surahId === 1 && verse.verse_number === 1}
                    actions={actions}
                  />
                </div>
              );
            }}
          />
        )}

        {/* What's next */}
        <footer className={cn("pt-10", isPlayerVisible && !(isWatch && isThisSurah) ? "pb-44 md:pb-32" : "pb-16")}>
          {!isWatch && <p className="text-center text-sm text-muted-foreground">End of {surah.name_simple}</p>}
          {isWatch && isThisSurah ? <UpNextPanel /> : nextSurah && (
            <Link
              href={surahLink(nextSurah.id)}
              className="group mt-5 flex items-center gap-4 rounded-2xl border border-border p-3 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SurahCover surah={nextSurah} size="sm" className="aspect-video w-32 shrink-0 rounded-xl sm:w-40" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-muted-foreground">Up next</span>
                <span className="block truncate text-lg font-semibold text-foreground">
                  <span className="mr-1.5 tabular-nums text-muted-foreground">{nextSurah.id}</span>{nextSurah.name_simple}
                </span>
                <span className="block truncate text-sm text-muted-foreground">{nextSurah.translated_name.name}, {nextSurah.verses_count} verses</span>
              </span>
              <ChevronRight className="mr-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          )}
          {prevSurah && (
            <p className="mt-4 text-center">
              <Link href={surahLink(prevSurah.id)} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
                <ChevronLeft className="h-4 w-4" />Previous: {prevSurah.name_simple}
              </Link>
            </p>
          )}
        </footer>
      </div>

      {!isWatch && <ScrollButtons
        className={isPlayerVisible ? "bottom-[160px] md:bottom-28" : "bottom-20 md:bottom-10"}
        onScrollToTop={() => window.scrollTo({ top: 0 })}
        onScrollToBottom={() => (isMushaf
          ? window.scrollTo({ top: document.documentElement.scrollHeight })
          : versesRef.current?.scrollToIndex({ index: verses.length - 1, align: "end" }))}
      />}

      {mode === "verses" && showMeaning && <WordTooltip />}

      <VerseTafsirModal
        isOpen={tafsir.isOpen}
        onClose={() => setTafsir((prev) => ({ ...prev, isOpen: false }))}
        verseKey={tafsir.verseKey}
        verseTextUthmani={tafsir.verseTextUthmani}
        tafsirId={tafsirId}
      />
    </div>
  );
};

const ReadQuran = () => {
  const { surahId } = useParams();
  const sIdStr = Array.isArray(surahId) ? surahId[0] : surahId ?? "";
  const sId = /^\d+$/.test(sIdStr) ? Number(sIdStr) : 0;
  return <SurahReader key={sId} surahId={sId} />;
};

export default ReadQuran;
