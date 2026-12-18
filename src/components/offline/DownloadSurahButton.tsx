"use client";

import { CheckCircle2, Download, Loader2, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDownloads } from "@/contexts/DownloadsContext";
import { usePreferredReciter } from "@/lib/listen";
import { getReciterName } from "@/lib/offline/downloads";
import { formatBytes } from "@/lib/offline/format";
import { cn } from "@/lib/utils";

interface Props {
  surahId: number;
  surahName: string;
  /** Defaults to the reciter chosen in the picker or settings. */
  reciterId?: number;
  className?: string;
}

const pillClass = "h-10 px-3 gap-2 rounded-full bg-secondary/40 border border-white/5 hover:bg-white/10 transition-all";

export function DownloadSurahButton({ surahId, surahName, reciterId: forReciter, className }: Props) {
  const { supported, active, statusOf, getRecord, enqueue, cancel, remove } = useDownloads();
  const preferred = usePreferredReciter();
  const reciterId = forReciter ?? preferred;

  if (!supported) return null;

  const status = statusOf(surahId, reciterId);
  const record = getRecord(surahId, reciterId);
  const id = `${surahId}:${reciterId}`;
  const progress = active?.id === id ? active.progress : null;
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  if (status === "saved" && record) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className={cn(pillClass, "text-emerald-500 hover:text-emerald-400", className)} title="Saved for offline">
            <CheckCircle2 className="w-4 h-4" />
            <span className="hidden sm:inline text-xs font-bold">Saved</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="font-normal">
            <p className="text-sm font-medium">Available offline</p>
            <p className="text-xs text-muted-foreground">{record.reciterName} · {formatBytes(record.bytes)}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive" onClick={() => void remove(record.id)}>
            <Trash2 className="w-4 h-4" /> Remove download
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  if (status === "downloading" || status === "queued") {
    return (
      <Button
        variant="ghost"
        size="sm"
        className={cn(pillClass, "text-primary", className)}
        onClick={() => cancel(id)}
        title="Cancel download"
        aria-label={status === "queued" ? `Waiting to download ${surahName}. Cancel` : `Downloading ${surahName}, ${percent}%. Cancel`}
      >
        <Loader2 className="w-4 h-4 animate-spin" />
        <span className="text-xs font-bold tabular-nums">{status === "queued" ? "Waiting" : `${percent}%`}</span>
        <X className="w-3.5 h-3.5 opacity-60" />
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn(pillClass, "text-muted-foreground hover:text-foreground", className)}
      onClick={() => enqueue([{ surahId, reciterId, label: surahName }])}
      title={`Download for offline (${getReciterName(reciterId)})`}
    >
      <Download className="w-4 h-4" />
      <span className="hidden sm:inline text-xs font-bold">Download</span>
    </Button>
  );
}
