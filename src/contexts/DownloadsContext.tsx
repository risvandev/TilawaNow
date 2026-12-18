"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  DOWNLOADS_CHANGED_EVENT,
  type DownloadProgress,
  type DownloadRecord,
  deleteAllDownloads,
  deleteDownload,
  downloadId,
  downloadSurah,
  isOfflineSupported,
  readRecords,
  requestPersistentStorage,
} from "@/lib/offline/downloads";

export interface DownloadJob {
  id: string;
  surahId: number;
  reciterId: number;
  label: string;
}

interface DownloadsContextType {
  supported: boolean;
  records: DownloadRecord[];
  queue: DownloadJob[];
  active: (DownloadJob & { progress: DownloadProgress | null }) | null;
  isOnline: boolean;
  getRecord: (surahId: number, reciterId: number) => DownloadRecord | undefined;
  statusOf: (surahId: number, reciterId: number) => "saved" | "downloading" | "queued" | "none";
  enqueue: (jobs: Omit<DownloadJob, "id">[]) => void;
  cancel: (id: string) => void;
  cancelAll: () => void;
  remove: (id: string) => Promise<void>;
  removeAll: () => Promise<void>;
}

const DownloadsContext = createContext<DownloadsContextType | undefined>(undefined);

export function useDownloads() {
  const context = useContext(DownloadsContext);
  if (!context) throw new Error("useDownloads must be used within DownloadsProvider");
  return context;
}

export function DownloadsProvider({ children }: { children: React.ReactNode }) {
  const [supported, setSupported] = useState(false);
  const [records, setRecords] = useState<DownloadRecord[]>([]);
  const [queue, setQueue] = useState<DownloadJob[]>([]);
  const [active, setActive] = useState<DownloadsContextType["active"]>(null);
  const [isOnline, setIsOnline] = useState(true);
  const abortRef = useRef<AbortController | null>(null);
  const runningRef = useRef(false);

  useEffect(() => {
    setSupported(isOfflineSupported());
    setRecords(readRecords());
    setIsOnline(navigator.onLine);
    const refresh = () => setRecords(readRecords());
    const online = () => setIsOnline(true);
    const offline = () => setIsOnline(false);
    window.addEventListener(DOWNLOADS_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh); // other tabs
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener(DOWNLOADS_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, []);

  const recordsById = useMemo(() => new Map(records.map((r) => [r.id, r])), [records]);

  const getRecord = useCallback(
    (surahId: number, reciterId: number) => recordsById.get(downloadId(surahId, reciterId)),
    [recordsById],
  );

  const statusOf = useCallback<DownloadsContextType["statusOf"]>((surahId, reciterId) => {
    const id = downloadId(surahId, reciterId);
    if (active?.id === id) return "downloading";
    if (queue.some((job) => job.id === id)) return "queued";
    if (recordsById.has(id)) return "saved";
    return "none";
  }, [active, queue, recordsById]);

  const enqueue = useCallback<DownloadsContextType["enqueue"]>((jobs) => {
    if (!isOfflineSupported()) {
      toast.error("This browser can't save surahs for offline use.");
      return;
    }
    void requestPersistentStorage();
    setQueue((current) => {
      const taken = new Set([...current.map((job) => job.id), ...readRecords().map((r) => r.id)]);
      const fresh = jobs
        .map((job) => ({ ...job, id: downloadId(job.surahId, job.reciterId) }))
        .filter((job) => !taken.has(job.id) && taken.add(job.id));
      return [...current, ...fresh];
    });
  }, []);

  const cancel = useCallback((id: string) => {
    setQueue((current) => current.filter((job) => job.id !== id));
    if (active?.id === id) abortRef.current?.abort();
  }, [active]);

  const cancelAll = useCallback(() => {
    setQueue([]);
    abortRef.current?.abort();
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteDownload(id);
  }, []);

  const removeAll = useCallback(async () => {
    cancelAll();
    await deleteAllDownloads();
  }, [cancelAll]);

  // Process the queue one surah at a time.
  useEffect(() => {
    if (runningRef.current || queue.length === 0) return;
    const job = queue[0];
    runningRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    setActive({ ...job, progress: null });
    setQueue((current) => current.slice(1));

    downloadSurah(job.surahId, job.reciterId, (progress) => {
      setActive((current) => (current?.id === job.id ? { ...current, progress } : current));
    }, controller.signal)
      .then(() => {
        toast.success(`${job.label} is saved for offline use`);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Download failed", error);
        const full = error instanceof DOMException && error.name === "QuotaExceededError";
        toast.error(full
          ? "Not enough storage space on this device. Remove some downloads and try again."
          : `Couldn't download ${job.label}. Check your connection and try again.`);
      })
      .finally(() => {
        runningRef.current = false;
        abortRef.current = null;
        setActive(null);
      });
  }, [queue, active]);

  // Warn before closing the tab mid-download.
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);

  const value = useMemo<DownloadsContextType>(() => ({
    supported, records, queue, active, isOnline, getRecord, statusOf, enqueue, cancel, cancelAll, remove, removeAll,
  }), [supported, records, queue, active, isOnline, getRecord, statusOf, enqueue, cancel, cancelAll, remove, removeAll]);

  return <DownloadsContext.Provider value={value}>{children}</DownloadsContext.Provider>;
}
