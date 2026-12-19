"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MushafPageData } from "@/lib/mushaf-layout";
import { sanitizeTajweedMarkup } from "@/lib/quran-markup";

/*
 * Every mushaf page has its own font. Adding a font to the document makes
 * the browser re-check all of the page's text, which stutters if it happens
 * mid-scroll, so loaded fonts wait for a pause in scrolling and are added
 * together.
 */
const fontLoads = new Map<number, Promise<void>>();
const loadedFonts = new Set<number>();
let waiting: { page: number; font: FontFace; done: () => void }[] = [];
let lastScroll = 0;
let flushTimer: ReturnType<typeof setTimeout> | undefined;

// Each page's words, so a newly loaded font can be warmed up (see below).
const pageText = new Map<number, string>();
let glyphPx = 0;

/*
 * The first time the browser draws text in a new font it does a lot of
 * one-off work. Doing it here, on an invisible copy of the page's words at
 * the same size, while nobody is scrolling, means the page itself appears
 * without a hitch.
 */
function warmUp(page: number) {
  const text = pageText.get(page);
  // Before any page has been fitted, take the size from the page column.
  if (!glyphPx) glyphPx = (document.querySelector(".mushaf-text")?.clientWidth ?? 0) * GLYPH_SIZE / 100;
  if (!text || !glyphPx) return;
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = `position:fixed;top:0;left:-100000px;visibility:hidden;white-space:pre;font-family:Mushaf${page};font-size:${glyphPx}px;line-height:1.95`;
  probe.textContent = text;
  document.body.append(probe);
  void probe.offsetWidth;
  probe.remove();
}

function quietFor(ms: number, then: () => void) {
  const quiet = performance.now() - lastScroll;
  if (quiet < ms) { setTimeout(() => quietFor(ms, then), ms - quiet); return; }
  then();
}

function flushFonts() {
  flushTimer = undefined;
  quietFor(180, () => {
    const batch = waiting;
    waiting = [];
    for (const { page, font } of batch) { document.fonts.add(font); loadedFonts.add(page); }
    // One page per idle moment, each only once scrolling has paused.
    const warmNext = (i: number) => {
      if (i >= batch.length) { batch.forEach(({ done }) => done()); return; }
      quietFor(120, () => {
        warmUp(batch[i].page);
        batch[i].done();
        (window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 16)))(() => warmNext(i + 1));
      });
    };
    warmNext(0);
  });
}

function loadPageFont(page: number) {
  let pending = fontLoads.get(page);
  if (!pending) {
    if (!lastScroll) {
      lastScroll = 1;
      window.addEventListener("scroll", () => { lastScroll = performance.now(); }, { passive: true });
    }
    const face = new FontFace(`Mushaf${page}`, `url(https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p${page}.woff2)`);
    pending = face.load().then(font => new Promise<void>((resolve) => {
      waiting.push({ page, font, done: resolve });
      flushTimer ??= setTimeout(flushFonts, 0);
    })).catch(error => {
      fontLoads.delete(page);
      throw error;
    });
    fontLoads.set(page, pending);
  }
  return pending;
}

/** Loads the fonts of the given pages a few at a time, nearest first. */
export function preloadPageFonts(pages: number[]) {
  if (typeof FontFace === "undefined") return;
  const queue = pages.filter((page) => !fontLoads.has(page));
  const next = (): Promise<void> | undefined => {
    const page = queue.shift();
    return page === undefined ? undefined : loadPageFont(page).catch(() => {}).then(next);
  };
  for (let i = 0; i < 3; i++) void next();
}

/*
 * Font size as a share of the page width (cqi). Each page's own font is
 * drawn so its lines are about the same width, so most pages fit at the
 * usual size; a page whose widest line overflows is shrunk once and
 * remembered. Sizing in cqi means a new window width needs no new fit.
 */
const GLYPH_SIZE = 6.03;
const TEXT_SIZE = 5;
const fittedSizes = new Map<string, number>();

interface Props {
  data: MushafPageData;
  script: string;
  currentVerseKey: string | null;
  currentWordPosition: number | null;
  onWord: (url: string | null) => void;
  onVerse: (key: string) => void;
  /** The surah being read, for the running head and its opening banner. */
  surah: { id: number; name_arabic: string };
}

const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);

type Row =
  | { kind: "text"; line: number; tokens: MushafPageData["lines"][number][1]; last: boolean }
  | { kind: "banner"; line: number }
  | { kind: "bismillah"; line: number };

/**
 * The page's lines in order. Where the surah begins, the lines before its
 * first verse hold its title banner and the Bismillah, as in print.
 */
function pageRows(data: MushafPageData, surahId: number): Row[] {
  const rows: Row[] = data.lines.map(([line, tokens], index) => ({ kind: "text", line, tokens, last: index === data.lines.length - 1 }));
  const opening = data.lines.find(([, tokens]) => tokens[0]?.verse.verse_number === 1 && tokens[0]?.word.position === 1);
  if (opening) {
    const start = opening[0];
    const before: Row[] = surahId === 1 || surahId === 9
      ? [{ kind: "banner", line: start - 1 }]
      : [{ kind: "banner", line: start - 2 }, { kind: "bismillah", line: start - 1 }];
    rows.unshift(...before.filter((row) => row.line >= 1 || row.kind === "bismillah"));
  }
  return rows;
}

function MushafPageInner({ data, script, currentVerseKey, currentWordPosition, onWord, onVerse, surah }: Props) {
  const { page, lines } = data;
  const sheet = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const wantsGlyphs = script === "text_uthmani" && typeof FontFace !== "undefined";
  // "loading" shows placeholder lines: drawing the fallback text first and
  // then the page font would lay the page out twice, and the fallback is slow.
  const [font, setFont] = useState<"loading" | "ready" | "failed">(() => (loadedFonts.has(page) ? "ready" : "loading"));
  const [near, setNear] = useState(false);
  const glyphs = wantsGlyphs && font === "ready";
  const showText = near && (!wantsGlyphs || font !== "loading");
  const key = `${page}|${glyphs ? "glyphs" : script}`;

  if (wantsGlyphs && !pageText.has(page)) {
    // Words as they're laid out: one line of glyphs per mushaf line.
    pageText.set(page, lines.map(([, tokens]) => tokens.map(({ word }) => word.code_v2 ?? "").join(" ")).join("\n"));
  }

  // Draw the page when it comes within reach; let it go again far away, so
  // the document stays small however far one reads.
  useEffect(() => {
    const element = sheet.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      setNear(entry.isIntersecting);
    }, { rootMargin: near ? "4000px 0px" : "1500px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near || !wantsGlyphs || font !== "loading") return;
    let mounted = true;
    // Offline or blocked: fall back to the Unicode text.
    loadPageFont(page).then(() => { if (mounted) setFont("ready"); }, () => { if (mounted) setFont("failed"); });
    return () => { mounted = false; };
  }, [near, wantsGlyphs, font, page]);

  // Shrink a page whose widest line doesn't fit. Reading widths here costs
  // nothing extra: the page has to be laid out to be drawn anyway.
  useLayoutEffect(() => {
    const element = body.current;
    if (!element || !showText || fittedSizes.has(key)) return;
    const available = element.clientWidth;
    if (!available) return;
    if (glyphs) glyphPx = available * GLYPH_SIZE / 100;
    let widest = available;
    for (const row of Array.from(element.children)) widest = Math.max(widest, row.scrollWidth);
    const base = glyphs ? GLYPH_SIZE : TEXT_SIZE;
    const size = widest > available + 1 ? Math.floor(base * (available - 2) / widest * 1000) / 1000 : base;
    if (size !== base) element.style.fontSize = `${size}cqi`;
    // A page's own font is loaded by now; the shared text font may not be.
    if (glyphs || document.fonts?.status !== "loading") fittedSizes.set(key, size);
  }, [key, showText, glyphs]);

  const size = fittedSizes.get(key) ?? (glyphs || (wantsGlyphs && font === "loading") ? GLYPH_SIZE : TEXT_SIZE);

  const rows = pageRows(data, surah.id);
  const juz = lines[0]?.[1][0]?.verse.juz_number;
  const centered = (row: Extract<Row, { kind: "text" }>) => page <= 2 || (row.last && row.line < 15);

  return (
    <section ref={sheet} id={`mushaf-page-${page}`} data-odd={page % 2 === 1} dir="rtl" aria-label={`Page ${page}`} aria-busy={!showText || undefined} className="mushaf-sheet mx-auto w-full max-w-2xl">
      <div className="mushaf-frame">
        <div className="mushaf-measure">
          <div className="mushaf-head" aria-hidden>
            <span>سورة {surah.name_arabic}</span>
            {juz ? <span>الجزء {arabicDigits(juz)}</span> : null}
          </div>
          <div ref={body} lang="ar" className="mushaf-text" style={{ fontSize: `${size}cqi`, fontFamily: glyphs ? `Mushaf${page}` : "var(--font-quran)" }}>
            {rows.map((row) => {
              if (row.kind === "banner") {
                return (
                  <div key={`b${row.line}`} className="surah-banner" role="heading" aria-level={2}>
                    <i aria-hidden style={{ right: "8%" }} /><span>سورة {surah.name_arabic}</span><i aria-hidden style={{ left: "8%" }} />
                  </div>
                );
              }
              if (row.kind === "bismillah") {
                return <div key={`s${row.line}`} className="bismillah-line"><span>بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span></div>;
              }
              if (!showText) {
                return (
                  <div key={row.line} className="mushaf-line" aria-hidden>
                    <span className={`my-[.6em] h-[.75em] rounded-full bg-current opacity-[.08] ${centered(row) ? "mx-auto w-1/2" : "w-full"}`} />
                  </div>
                );
              }
              return (
                <div key={row.line} data-line={row.line} className="mushaf-line" data-centered={centered(row)}>
                  {row.tokens.map(({ word, verse }) => {
                    const end = word.char_type_name === "end";
                    const arabic = word.text_uthmani || (end ? verse.verse_number.toLocaleString("ar-EG") : "");
                    const selected = word[script as keyof typeof word];
                    const fallback = typeof selected === "string" && selected ? selected : arabic;
                    return (
                      <button key={word.id} type="button" id={word.position === 1 ? `verse-${verse.verse_key}` : undefined}
                        className={currentVerseKey === verse.verse_key && currentWordPosition === word.position ? "word-highlight" : undefined}
                        aria-label={end ? `Play from verse ${verse.verse_key}` : arabic}
                        onClick={() => end ? onVerse(verse.verse_key) : onWord(word.audio_url)}>
                        {glyphs && word.code_v2 ? (
                          <span aria-hidden="true" data-glyph={word.code_v2} />
                        ) : script === "text_uthmani_tajweed" ? (
                          <span dangerouslySetInnerHTML={{ __html: sanitizeTajweedMarkup(fallback) }} />
                        ) : <span>{fallback}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
          <div className="mushaf-foot"><span aria-label={`Page ${page}`}>{arabicDigits(page)}</span></div>
        </div>
      </div>
    </section>
  );
}

const pageVerses = new WeakMap<MushafPageData, Set<string>>();
function versesOn(data: MushafPageData) {
  let keys = pageVerses.get(data);
  if (!keys) {
    keys = new Set(data.lines.flatMap(([, tokens]) => tokens.map(({ verse }) => verse.verse_key)));
    pageVerses.set(data, keys);
  }
  return keys;
}

/** A page re-renders only when the recited word is, or was, on it. */
export const MushafPage = memo(MushafPageInner, (a, b) => {
  if (a.data !== b.data || a.script !== b.script || a.onWord !== b.onWord || a.onVerse !== b.onVerse || a.surah !== b.surah) return false;
  const keys = versesOn(b.data);
  const involved = (a.currentVerseKey && keys.has(a.currentVerseKey)) || (b.currentVerseKey && keys.has(b.currentVerseKey));
  return !involved || (a.currentVerseKey === b.currentVerseKey && a.currentWordPosition === b.currentWordPosition);
});
