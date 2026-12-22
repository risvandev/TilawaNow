"use client";

import { memo, useEffect, useState } from "react";
import type { Word } from "@/lib/quran-api";
import { sanitizeTajweedMarkup } from "@/lib/quran-markup";

export const toArabicNumerals = (num: number | string | undefined | null) =>
  num === undefined || num === null ? "" : num.toString().replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);

let currentWordAudio: HTMLAudioElement | null = null;

/** Plays one word's pronunciation, unless a recitation is playing. */
export function playWordAudio(audioUrl: string | null) {
  if (!audioUrl) return;
  if (typeof window !== "undefined" && (window as unknown as { isQuranPlaying?: boolean }).isQuranPlaying) return;
  if (currentWordAudio) {
    currentWordAudio.pause();
    currentWordAudio.currentTime = 0;
  }
  const url = audioUrl.startsWith("//") ? `https:${audioUrl}` : audioUrl.startsWith("http") ? audioUrl : `https://verses.quran.com/${audioUrl}`;
  currentWordAudio = new Audio(url);
  currentWordAudio.play().catch((error) => {
    if (error.name !== "AbortError") console.error("Could not play word audio", url, error);
  });
}

const WAQF_SIGNS = new Set(["ط", "م", "ج", "ز", "ص", "قلى", "قل", "لا", "صلى", "صل", "ق", "س", "ع"]);

function cleanArabic(text: string) {
  return text
    // Private-use characters show as empty boxes in some scripts.
    .replace(/[\uE000-\uF8FF]/g, "")
    // Let pause marks join the letter before them.
    .replace(/[\s\u200B-\u200D]+([\u0615\u06D6-\u06DC\u06DF-\u06ED])/g, "$1");
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The same text QuranWord draws, as plain HTML, so a layout can be measured
 * without rendering React components (the Watch view uses it to fit verses).
 */
export function wordMeasureHtml(word: Word, verseNumber: number, script: string) {
  if (word.char_type_name === "end") return `<span class="verse-end">\u06DD${toArabicNumerals(verseNumber)}</span>`;
  const raw = (word as unknown as Record<string, string>)[script] || word.text_uthmani || "";
  const text = cleanArabic(raw.replace(/<[^>]*>/g, "")).trim();
  if (WAQF_SIGNS.has(text)) return `<sup style="font-size:.5em">${escapeHtml(text)}</sup>`;
  return `<span>${escapeHtml(text)}</span>`;
}

/** One word of a verse: tap to hear it, hover to see its meaning. */
export const QuranWord = memo(function QuranWord({
  word,
  verseNumber,
  script,
  showMeaning,
  showTransliteration,
  highlighted,
}: {
  word: Word;
  verseNumber: number;
  script: string;
  showMeaning: boolean;
  showTransliteration: boolean;
  highlighted: boolean;
}) {
  const text = cleanArabic(((word as unknown as Record<string, string>)[script] || word.text_uthmani || "")).trim();

  if (word.char_type_name === "end") {
    return (
      <span className="verse-end" aria-label={`End of verse ${verseNumber}`}>
        <span aria-hidden>{"\u06DD" + toArabicNumerals(verseNumber)}</span>
      </span>
    );
  }

  if (WAQF_SIGNS.has(text)) {
    return <sup className="select-none text-[0.5em] text-muted-foreground" title={`Pause sign ${text}`}>{text}</sup>;
  }

  const code = text.codePointAt(0) ?? 0;
  const structural = (code >= 0x0600 && code <= 0x0607) || (code >= 0x0610 && code <= 0x061f) || (code >= 0x06d0 && code <= 0x06ff);
  if (word.char_type_name !== "word" || (text.length <= 2 && structural)) {
    return <span className="select-none text-muted-foreground">{text}</span>;
  }

  const meaning = showMeaning ? word.translation?.text : undefined;
  const transliteration = showMeaning && showTransliteration ? word.transliteration?.text : undefined;

  // One element per word keeps long surahs light; the meaning is shown by
  // the reader's shared tooltip (see WordTooltip).
  return (
    <span
      className="quran-word"
      data-highlighted={highlighted || undefined}
      data-meaning={meaning || undefined}
      data-transliteration={transliteration || undefined}
      onClick={(event) => { event.stopPropagation(); playWordAudio(word.audio_url); }}
      dangerouslySetInnerHTML={script === "text_uthmani_tajweed" ? { __html: sanitizeTajweedMarkup(text) } : undefined}
    >
      {script !== "text_uthmani_tajweed" ? text : undefined}
    </span>
  );
}, (a, b) => a.word.id === b.word.id && a.highlighted === b.highlighted && a.script === b.script
  && a.showMeaning === b.showMeaning && a.showTransliteration === b.showTransliteration);

/** The meaning of the word under the pointer, for devices that can hover. */
export function WordTooltip() {
  const [tip, setTip] = useState<{ meaning?: string; transliteration?: string; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    let current: Element | null = null;
    const onOver = (event: MouseEvent) => {
      const word = (event.target as Element | null)?.closest?.(".quran-word[data-meaning], .quran-word[data-transliteration]") ?? null;
      if (word === current) return;
      current = word;
      if (!word) { setTip(null); return; }
      const box = word.getBoundingClientRect();
      setTip({
        meaning: word.getAttribute("data-meaning") ?? undefined,
        transliteration: word.getAttribute("data-transliteration") ?? undefined,
        x: box.left + box.width / 2,
        y: box.top,
      });
    };
    const hide = () => { current = null; setTip(null); };
    document.addEventListener("mouseover", onOver, { passive: true });
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      document.removeEventListener("mouseover", onOver);
      window.removeEventListener("scroll", hide);
    };
  }, []);

  if (!tip) return null;
  return (
    <span role="tooltip" className="word-tip" style={{ left: tip.x, top: tip.y }}>
      {tip.meaning && <span className="block text-sm font-medium text-foreground">{tip.meaning}</span>}
      {tip.transliteration && <span className="block text-xs text-muted-foreground">{tip.transliteration}</span>}
    </span>
  );
}
