"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Fuse from "fuse.js";
import { BookOpen, CornerDownLeft, FileText, Loader2, Search } from "lucide-react";
import { Command as CommandPrimitive } from "cmdk";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { SurahCover } from "@/components/listen/SurahCover";
import { ReciterAvatar } from "@/components/listen/ReciterAvatar";
import { useSidebar } from "@/components/layout/AppSidebar";
import { useSurahs } from "@/hooks/use-quran-queries";
import { usePreferredReciter } from "@/lib/listen";
import {
  AVAILABLE_RECITERS,
  type Surah,
  type VerseSearchResult,
  searchVerses,
} from "@/lib/quran-api";
import { cn } from "@/lib/utils";

const PAGES = [
  { label: "Home", path: "/" },
  { label: "Reciters", path: "/reciters" },
  { label: "Library", path: "/library" },
  { label: "Listen later", path: "/playlist/listen-later" },
  { label: "Downloads", path: "/downloads" },
  { label: "Read the Quran", path: "/read" },
  { label: "Ask AI", path: "/ai" },
  { label: "Your progress", path: "/dashboard" },
  { label: "Settings", path: "/settings" },
  { label: "Help", path: "/help" },
];

/** "18:10", "18 10" or "18.10" → surah 18, verse 10. */
function parseReference(query: string, surahs: Surah[]) {
  const match = query.trim().match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/);
  if (!match) return null;
  const surah = surahs.find((s) => s.id === Number(match[1]));
  const verse = Number(match[2]);
  return surah && verse >= 1 && verse <= surah.verses_count ? { surah, verse } : null;
}

const stripTags = (html: string) => html.replace(/<[^>]*>/g, "");

export function GlobalSearch() {
  const { isSearchOpen, setSearchOpen } = useSidebar();
  const router = useRouter();
  const { data: surahs = [] } = useSurahs();
  const reciterId = usePreferredReciter();
  const [query, setQuery] = useState("");
  const [verses, setVerses] = useState<VerseSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const fuse = useMemo(() => new Fuse(surahs, {
    keys: ["name_simple", "name_complex", "name_arabic", "translated_name.name"],
    threshold: 0.35,
    ignoreLocation: true,
  }), [surahs]);

  const q = query.trim();
  const reference = useMemo(() => parseReference(q, surahs), [q, surahs]);
  const isReference = reference !== null;
  const surahResults = useMemo(() => {
    if (!q) return surahs.filter((s) => [1, 18, 36, 55, 67, 112].includes(s.id));
    if (/^\d{1,3}$/.test(q)) return surahs.filter((s) => s.id === Number(q));
    return fuse.search(q, { limit: 6 }).map((r) => r.item);
  }, [q, surahs, fuse]);
  const reciterResults = q
    ? AVAILABLE_RECITERS.filter((r) => /^reciters?$/i.test(q) || `${r.name} ${r.short} ${r.arabic}`.toLowerCase().includes(q.toLowerCase()))
    : [];
  const pageResults = q.length >= 2 ? PAGES.filter((p) => p.label.toLowerCase().includes(q.toLowerCase())) : [];

  // Search verse text (Arabic or translation) after a short pause in typing.
  useEffect(() => {
    if (q.length < 3 || isReference || /^\d+$/.test(q)) {
      setVerses((current) => (current.length ? [] : current));
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      searchVerses(q, controller.signal)
        .then(setVerses)
        .catch(() => { if (!controller.signal.aborted) setVerses([]); })
        .finally(() => { if (!controller.signal.aborted) setSearching(false); });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [q, isReference]);

  const close = () => {
    setSearchOpen(false);
    setQuery("");
  };
  const go = (path: string) => {
    close();
    router.push(path);
  };

  const surahName = (key: string) => surahs.find((s) => s.id === Number(key.split(":")[0]))?.name_simple ?? "Surah";
  const nothing = q && !reference && surahResults.length === 0 && reciterResults.length === 0
    && pageResults.length === 0 && verses.length === 0 && !searching;

  return (
    <Dialog open={isSearchOpen} onOpenChange={(open) => (open ? setSearchOpen(true) : close())}>
      <DialogContent
        className={cn(
          "gap-0 overflow-hidden p-0 [&>button]:hidden",
          "max-md:inset-0 max-md:h-dvh max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none max-md:border-0",
          "md:top-[12vh] md:max-w-2xl md:translate-y-0 md:rounded-2xl",
        )}
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <CommandPrimitive shouldFilter={false} loop className="flex h-full flex-col bg-popover text-popover-foreground">
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
            <CommandPrimitive.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Surah, verse like 18:10, word or reciter"
              className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              autoFocus
            />
            {searching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Searching verses" />}
            <button type="button" onClick={close} className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-foreground md:hidden">
              Cancel
            </button>
          </div>

          <CommandPrimitive.List className="flex-1 overflow-y-auto overscroll-contain p-2 md:max-h-[60vh] [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground">
            {nothing && (
              <p className="px-3 py-10 text-center text-sm text-muted-foreground">
                No surahs, reciters or verses match “{q}”. Try a surah name, a number like 18:10, or another word.
              </p>
            )}

            {reference && (
              <CommandPrimitive.Group heading="Go to verse">
                <Item value={`ref-${reference.surah.id}-${reference.verse}`} onSelect={() => go(`/read/${reference.surah.id}?verse=${reference.verse}`)}>
                  <CornerDownLeft className="h-4 w-4 text-muted-foreground" />
                  <span>{reference.surah.name_simple}, verse {reference.verse}</span>
                </Item>
              </CommandPrimitive.Group>
            )}

            {surahResults.length > 0 && (
              <CommandPrimitive.Group heading={q ? "Surahs" : "Popular surahs"}>
                {surahResults.map((surah) => (
                  <Item key={surah.id} value={`surah-${surah.id}`} onSelect={() => go(`/read/${surah.id}`)}>
                    <SurahCover surah={surah} size="sm" className="h-9 w-16 shrink-0 rounded-md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{surah.id}. {surah.name_simple}</span>
                      <span className="block truncate text-xs text-muted-foreground">{surah.translated_name.name}, {surah.verses_count} verses</span>
                    </span>
                  </Item>
                ))}
              </CommandPrimitive.Group>
            )}

            {reciterResults.length > 0 && (
              <CommandPrimitive.Group heading="Reciters">
                {reciterResults.map((reciter) => (
                  <Item
                    key={reciter.id}
                    value={`reciter-${reciter.id}`}
                    onSelect={() => go(`/reciters/${reciter.id}`)}
                  >
                    <ReciterAvatar reciterId={reciter.id} className="h-9 w-9" />
                    <span className="flex-1 truncate">{reciter.name.replace(" (Default)", "")}</span>
                    <span className="text-xs text-muted-foreground">{reciter.id === reciterId ? "Your reciter" : reciter.style}</span>
                  </Item>
                ))}
              </CommandPrimitive.Group>
            )}

            {verses.length > 0 && (
              <CommandPrimitive.Group heading="Verses">
                {verses.map((verse) => {
                  const [s, v] = verse.verse_key.split(":");
                  const translation = verse.translations?.[0]?.text;
                  return (
                    <Item key={verse.verse_key} value={`verse-${verse.verse_key}`} onSelect={() => go(`/read/${s}?verse=${v}`)}>
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 self-start text-muted-foreground" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-muted-foreground">{surahName(verse.verse_key)} {verse.verse_key}</span>
                        <span className="line-clamp-2 text-sm">{translation ? stripTags(translation) : verse.text}</span>
                      </span>
                    </Item>
                  );
                })}
              </CommandPrimitive.Group>
            )}

            {pageResults.length > 0 && (
              <CommandPrimitive.Group heading="Pages">
                {pageResults.map((page) => (
                  <Item key={page.path} value={`page-${page.path}`} onSelect={() => go(page.path)}>
                    <BookOpen className="h-4 w-4 text-muted-foreground" />
                    <span>{page.label}</span>
                  </Item>
                ))}
              </CommandPrimitive.Group>
            )}
          </CommandPrimitive.List>
        </CommandPrimitive>
      </DialogContent>
    </Dialog>
  );
}

function Item({ children, value, onSelect }: { children: React.ReactNode; value: string; onSelect: () => void }) {
  return (
    <CommandPrimitive.Item
      value={value}
      onSelect={onSelect}
      className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm outline-none data-[selected=true]:bg-muted"
    >
      {children}
    </CommandPrimitive.Item>
  );
}
