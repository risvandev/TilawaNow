"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, HardDrive, Loader2, Search, Smartphone, Trash2, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useDownloads } from "@/contexts/DownloadsContext";
import { useSurahs } from "@/hooks/use-quran-queries";
import { AVAILABLE_RECITERS, getPreferredReciterId } from "@/lib/quran-api";
import { fetchRecitationSizes, getReciterName, getStorageEstimate } from "@/lib/offline/downloads";
import { formatBytes } from "@/lib/offline/format";
import { cn } from "@/lib/utils";

function useIsIosBrowser() {
  const [value, setValue] = useState(false);
  useEffect(() => {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setValue(ios && !standalone);
  }, []);
  return value;
}

export default function DownloadsPage() {
  const { supported, records, queue, active, isOnline, statusOf, enqueue, cancel, cancelAll, remove, removeAll } = useDownloads();
  const { data: surahs = [], isLoading: surahsLoading } = useSurahs();
  const [preferredReciterId, setPreferredReciterId] = useState(7);
  const [reciterId, setReciterId] = useState(7);
  const [sizes, setSizes] = useState<Map<number, number>>(new Map());
  const [storage, setStorage] = useState({ usage: 0, quota: 0 });
  const [query, setQuery] = useState("");
  const isIos = useIsIosBrowser();
  // Set by the service worker when an offline page wasn't saved.
  const [cameFromMissingPage, setCameFromMissingPage] = useState(false);

  useEffect(() => {
    const preferred = getPreferredReciterId();
    setPreferredReciterId(preferred);
    setReciterId(preferred);
    setCameFromMissingPage(new URLSearchParams(window.location.search).has("missing"));
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    fetchRecitationSizes(reciterId).then((result) => { if (!cancelled) setSizes(result); });
    return () => { cancelled = true; };
  }, [reciterId, isOnline]);

  useEffect(() => {
    void getStorageEstimate().then(setStorage);
  }, [records, active]);

  const saved = useMemo(
    () => [...records].sort((a, b) => a.surahId - b.surahId || a.reciterName.localeCompare(b.reciterName)),
    [records],
  );
  const savedBytes = saved.reduce((sum, record) => sum + record.bytes, 0);

  const missing = surahs.filter((surah) => statusOf(surah.id, reciterId) === "none");
  const missingBytes = missing.reduce((sum, surah) => sum + (sizes.get(surah.id) ?? 0), 0);

  const visibleSurahs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter((surah) =>
      surah.name_simple.toLowerCase().includes(q)
      || surah.translated_name.name.toLowerCase().includes(q)
      || String(surah.id) === q);
  }, [surahs, query]);

  const downloadAll = () => enqueue(missing.map((surah) => ({
    surahId: surah.id,
    reciterId,
    label: `Surah ${surah.name_simple}`,
  })));

  const percent = active?.progress && active.progress.total > 0
    ? Math.round((active.progress.done / active.progress.total) * 100)
    : 0;

  if (!supported) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Downloads</h1>
        <p className="mt-3 text-muted-foreground">
          This browser can&apos;t save surahs for offline use. Try a recent version of Chrome, Edge, Firefox or Safari.
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 md:px-6 py-6 md:py-10 space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Downloads</h1>
        <p className="text-muted-foreground">Save surahs on this device to read and listen without internet.</p>
      </header>

      {!isOnline && (
        <div role="status" className="flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          <WifiOff className="w-4 h-4 shrink-0 text-amber-500" />
          {cameFromMissingPage
            ? "You're offline, and that page isn't saved on this device. Your saved surahs below still work."
            : "You're offline. Your saved surahs below still work."}
        </div>
      )}

      {isIos && (
        <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-secondary/30 px-4 py-3 text-sm text-muted-foreground">
          <Smartphone className="w-4 h-4 mt-0.5 shrink-0" />
          <p>
            On iPhone and iPad, Safari can delete saved surahs if you don&apos;t open TilawaNow for a few weeks.
            To keep them, tap <span className="text-foreground">Share → Add to Home Screen</span> and use TilawaNow from there.
          </p>
        </div>
      )}

      <section className="rounded-2xl border border-white/10 bg-secondary/20 p-4 md:p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <HardDrive className="w-4 h-4 text-muted-foreground" />
          Storage
        </div>
        <Progress value={storage.quota ? Math.min(100, (storage.usage / storage.quota) * 100) : 0} className="h-2" />
        <p className="text-xs text-muted-foreground">
          Downloads use {formatBytes(savedBytes)}
          {storage.quota > 0 && <> · {formatBytes(Math.max(0, storage.quota - storage.usage))} free for TilawaNow on this device</>}
        </p>
      </section>

      {(active || queue.length > 0) && (
        <section aria-live="polite" className="rounded-2xl border border-primary/30 bg-primary/5 p-4 md:p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium truncate">{active ? `Downloading ${active.label}` : "Starting…"}</p>
              <p className="text-xs text-muted-foreground">
                {active?.progress ? `${active.progress.done} of ${active.progress.total} files · ${formatBytes(active.progress.bytes)}` : "Preparing…"}
                {queue.length > 0 && ` · ${queue.length} more waiting`}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={cancelAll} className="shrink-0">
              <X className="w-4 h-4 mr-1" /> Cancel{queue.length > 0 ? " all" : ""}
            </Button>
          </div>
          <Progress value={percent} className="h-2" />
          <p className="text-xs text-muted-foreground">Keep this tab open until downloads finish.</p>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Saved on this device</h2>
          {saved.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">Remove all</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove all downloads?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This deletes {saved.length} saved {saved.length === 1 ? "surah" : "surahs"} ({formatBytes(savedBytes)}) from this device. You can download them again later.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep them</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void removeAll()}>Remove all</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>

        {saved.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-muted-foreground">
            Nothing saved yet. Download a surah below, or tap <span className="text-foreground">Download</span> at the top of any surah.
          </p>
        ) : (
          <ul className="divide-y divide-white/5 rounded-2xl border border-white/10 overflow-hidden">
            {saved.map((record) => (
              <li key={record.id} className="flex items-center gap-3 px-4 py-3 bg-secondary/10">
                <span className="w-9 h-9 shrink-0 rounded-xl bg-secondary/60 grid place-items-center text-xs font-bold tabular-nums">
                  {record.surahId}
                </span>
                <Link href={`/read/${record.surahId}`} className="min-w-0 flex-1 group">
                  <p className="font-medium truncate group-hover:text-primary transition-colors">
                    {record.surahName} <span className="font-arabic text-muted-foreground">{record.surahNameArabic}</span>
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {formatBytes(record.bytes)} · {record.reciterName} · {record.versesCount} ayahs
                  </p>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => void remove(record.id)}
                  aria-label={`Remove ${record.surahName} (${record.reciterName})`}
                  title="Remove download"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Download surahs</h2>
            <p className="text-xs text-muted-foreground">
              Saves the Arabic text, your current translation and the recitation.
            </p>
          </div>
          <Select value={String(reciterId)} onValueChange={(value) => setReciterId(Number(value))}>
            <SelectTrigger className="sm:w-72" aria-label="Reciter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AVAILABLE_RECITERS.map((reciter) => (
                <SelectItem key={reciter.id} value={String(reciter.id)}>
                  {getReciterName(reciter.id)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {reciterId !== preferredReciterId && (
          <p className="text-xs text-amber-500">
            Offline playback uses the reciter chosen in <Link href="/settings" className="underline">Settings</Link> ({getReciterName(preferredReciterId)}).
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a surah"
              aria-label="Find a surah"
              className="pl-9"
            />
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="hero" disabled={!isOnline || missing.length === 0 || surahsLoading} className="gap-2">
                <Download className="w-4 h-4" />
                {missing.length === 0 && surahs.length > 0 ? "All saved" : "Download all"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Download {missing.length === surahs.length ? "the whole Quran" : `${missing.length} surahs`}?</AlertDialogTitle>
                <AlertDialogDescription>
                  With {getReciterName(reciterId)} this is about {missingBytes ? formatBytes(missingBytes) : "1–2 GB"}.
                  Use Wi-Fi, and keep this tab open until it finishes.
                  {storage.quota > 0 && missingBytes > storage.quota - storage.usage && (
                    <span className="block mt-2 text-destructive">
                      This device may not have enough free space ({formatBytes(Math.max(0, storage.quota - storage.usage))} available).
                    </span>
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Not now</AlertDialogCancel>
                <AlertDialogAction onClick={downloadAll}>Download</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <ul className="divide-y divide-white/5 rounded-2xl border border-white/10 overflow-hidden">
          {surahsLoading && (
            <li className="px-4 py-6 text-center text-sm text-muted-foreground">Loading surahs…</li>
          )}
          {visibleSurahs.map((surah) => {
            const status = statusOf(surah.id, reciterId);
            const id = `${surah.id}:${reciterId}`;
            const size = sizes.get(surah.id);
            return (
              <li key={surah.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-8 text-xs text-muted-foreground tabular-nums">{surah.id}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{surah.name_simple}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {size ? `${formatBytes(size)} · ` : ""}{surah.verses_count} ayahs · {surah.translated_name.name}
                  </p>
                </div>
                {status === "saved" ? (
                  <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-500 px-3">
                    <CheckCircle2 className="w-4 h-4" /> Saved
                  </span>
                ) : status === "downloading" || status === "queued" ? (
                  <Button variant="ghost" size="sm" onClick={() => cancel(id)} className="gap-1.5 text-primary" aria-label={`Cancel ${surah.name_simple}`}>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="tabular-nums text-xs">{status === "queued" ? "Waiting" : `${percent}%`}</span>
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!isOnline}
                    className={cn("gap-1.5 text-muted-foreground hover:text-foreground")}
                    onClick={() => enqueue([{ surahId: surah.id, reciterId, label: `Surah ${surah.name_simple}` }])}
                    aria-label={`Download ${surah.name_simple}`}
                  >
                    <Download className="w-4 h-4" />
                    <span className="text-xs">Download</span>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
