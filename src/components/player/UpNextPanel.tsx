"use client";

import Link from "next/link";
import { SkipForward, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { SurahCover } from "@/components/listen/SurahCover";
import { useUpNext } from "@/contexts/UpNextContext";
import { useSurahs } from "@/hooks/use-quran-queries";
import { getReciterShortName } from "@/lib/quran-api";

/** The queue after the current surah, and the autoplay switch. */
export function UpNextPanel({ onNavigate }: { onNavigate?: () => void }) {
  const { queue, source, autoplay, setAutoplay, next, removeAt, clear, skip } = useUpNext();
  const { data: surahs = [] } = useSurahs();
  const surah = (id: number) => surahs.find((s) => s.id === id);
  const autoNext = !queue.length && next ? surah(next.surahId) : undefined;

  return (
    <section aria-labelledby="up-next" className="w-full max-w-lg mx-auto text-left">
      <div className="flex items-center gap-3 pb-2">
        <h3 id="up-next" className="font-semibold text-foreground">Up next</h3>
        {source && <span className="truncate text-sm text-muted-foreground">from {source}</span>}
        <label className="ml-auto flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
          Autoplay
          <Switch checked={autoplay} onCheckedChange={setAutoplay} aria-label="Autoplay the next surah" />
        </label>
      </div>

      {queue.length > 0 ? (
        <>
          <ol className="max-h-64 space-y-1 overflow-y-auto">
            {queue.map((item, index) => {
              const s = surah(item.surahId);
              return (
                <li key={`${index}-${item.surahId}-${item.reciterId}`} className="flex items-center gap-3 rounded-lg p-1">
                  {s && <SurahCover surah={s} size="sm" className="aspect-video w-20 shrink-0 rounded-md" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{s?.name_simple ?? `Surah ${item.surahId}`}</span>
                    <span className="block truncate text-xs text-muted-foreground">{getReciterShortName(item.reciterId)}</span>
                  </span>
                  <button type="button" onClick={() => removeAt(index)} aria-label={`Remove ${s?.name_simple ?? "surah"} from the queue`} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => void skip()} className="inline-flex h-9 items-center gap-2 rounded-full bg-muted px-4 text-sm font-medium"><SkipForward className="h-4 w-4" />Play next now</button>
            <button type="button" onClick={clear} className="h-9 rounded-full px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">Clear queue</button>
          </div>
        </>
      ) : autoNext && next ? (
        <div className="flex items-center gap-3 rounded-lg p-1">
          <SurahCover surah={autoNext} size="sm" className="aspect-video w-20 shrink-0 rounded-md" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">{autoNext.name_simple}</span>
            <span className="block truncate text-xs text-muted-foreground">Plays automatically, {getReciterShortName(next.reciterId)}</span>
          </span>
          <button type="button" onClick={() => void skip()} aria-label={`Play ${autoNext.name_simple} now`} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
            <SkipForward className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {autoplay ? "This is the last surah." : "Playback stops after this surah."} Use Play next or Add to queue from any surah’s menu, or play a{" "}
          <Link href="/library#playlists" onClick={onNavigate} className="font-medium text-foreground underline underline-offset-4">playlist</Link>.
        </p>
      )}
    </section>
  );
}
