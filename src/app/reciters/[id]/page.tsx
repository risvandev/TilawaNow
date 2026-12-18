"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, Play } from "lucide-react";
import { toast } from "sonner";
import { FollowButton } from "@/components/listen/FollowButton";
import { ReciterAvatar } from "@/components/listen/ReciterAvatar";
import { SurahCard } from "@/components/listen/SurahCard";
import { CardGrid } from "@/components/listen/Shelf";
import { useSurahActions } from "@/components/listen/useSurahActions";
import { useDownloads } from "@/contexts/DownloadsContext";
import { useUpNext } from "@/contexts/UpNextContext";
import { useSurahs } from "@/hooks/use-quran-queries";
import { describeLength, usePreferredReciter } from "@/lib/listen";
import { getReciter, getReciterShortName, reciterDisplayName, setPreferredReciterId } from "@/lib/quran-api";
import { cn } from "@/lib/utils";

type Sort = "order" | "shortest" | "saved";

export default function ReciterChannel() {
  const params = useParams<{ id: string }>();
  const reciterId = Number(params.id);
  const reciter = getReciter(reciterId);
  const { data: surahs = [], isLoading } = useSurahs();
  const { durations, cardProps } = useSurahActions(reciter ? reciterId : undefined);
  const { records } = useDownloads();
  const { playAll } = useUpNext();
  const preferred = usePreferredReciter();
  const [sort, setSort] = useState<Sort>("order");

  const saved = useMemo(() => new Set(records.filter((r) => r.reciterId === reciterId).map((r) => r.surahId)), [records, reciterId]);
  const total = durations ? Object.values(durations).reduce((sum, s) => sum + s, 0) : 0;

  const list = useMemo(() => {
    if (sort === "saved") return surahs.filter((s) => saved.has(s.id));
    if (sort === "shortest" && durations) return [...surahs].sort((a, b) => (durations[a.id] ?? 0) - (durations[b.id] ?? 0));
    return surahs;
  }, [sort, surahs, saved, durations]);

  if (!reciter) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-xl font-semibold">This reciter isn’t available</h1>
        <p className="mt-2 text-sm text-muted-foreground">The link may be from an older version of TilawaNow.</p>
        <Link href="/reciters" className="mt-6 inline-flex h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background">See all reciters</Link>
      </div>
    );
  }

  const name = reciterDisplayName(reciterId);
  const sortChip = (value: Sort, label: string) => (
    <button
      type="button"
      onClick={() => setSort(value)}
      aria-pressed={sort === value}
      className={cn(
        "h-9 shrink-0 rounded-lg px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
        sort === value ? "bg-foreground text-background" : "bg-muted text-foreground hover:bg-muted/70",
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 pb-12 pt-6 md:px-6">
      <header className="flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-center sm:gap-6">
        <ReciterAvatar reciterId={reciterId} className="h-24 w-24 md:h-36 md:w-36" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-4xl">{name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {reciter.style}, complete Quran{total ? `, ${describeLength(total)}` : ""}
            {saved.size ? `. ${saved.size} ${saved.size === 1 ? "surah" : "surahs"} downloaded` : ""}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void playAll(surahs.map((s) => ({ surahId: s.id, reciterId })), `${getReciterShortName(reciterId)}, complete Quran`)}
              disabled={!surahs.length}
              className="inline-flex h-9 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />Play from Al-Fatihah
            </button>
            <FollowButton reciterId={reciterId} quiet />
            {preferred === reciterId ? (
              <span className="inline-flex h-9 items-center gap-1.5 px-2 text-sm text-muted-foreground"><Check className="h-4 w-4" />Your current reciter</span>
            ) : (
              <button
                type="button"
                onClick={() => { setPreferredReciterId(reciterId); toast.success(`Now listening with ${getReciterShortName(reciterId)}`); }}
                className="h-9 rounded-full px-4 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                Make my reciter
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="my-6 flex gap-2 overflow-x-auto scrollbar-hide">
        {sortChip("order", "In order")}
        {sortChip("shortest", "Shortest first")}
        {sortChip("saved", "Downloaded")}
      </div>

      {isLoading ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Loading surahs…</p>
      ) : list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-5 py-8 text-sm text-muted-foreground">
          No surahs by {getReciterShortName(reciterId)} are downloaded yet. Open a surah’s menu and choose Download for offline.
        </p>
      ) : (
        <CardGrid>
          {list.map((surah) => <SurahCard key={surah.id} surah={surah} {...cardProps(surah)} />)}
        </CardGrid>
      )}
    </div>
  );
}
