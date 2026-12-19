"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, HardDrive, Trash2, Upload, User, UserRoundCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { emptyUserData, mergeUserData, parseUserData } from "@/lib/user-data/model";
import { exportUserData, getUserData, replaceUserData, updateUserData, useUserData } from "@/lib/user-data/store";

const panelClass = "space-y-4 rounded-2xl border border-border bg-card p-5";
const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

/** Settings → Your data: name, backups, old-account import and clearing data. */
export function YourDataPanel() {
  const data = useUserData();
  const [name, setName] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => setName(data.name ?? ""), [data.name]);

  const saveName = () => {
    const trimmed = name.trim().slice(0, 80);
    if (trimmed === (data.name ?? "")) return;
    updateUserData((current) => ({ ...current, name: trimmed || null }));
    toast.success(trimmed ? "Name saved" : "Name removed");
  };

  const downloadBackup = () => {
    const url = URL.createObjectURL(exportUserData());
    const link = document.createElement("a");
    link.href = url;
    link.download = `tilawanow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const restoreBackup = async (file: File) => {
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error("too large");
      const json = JSON.parse(await file.text());
      const incoming = parseUserData(json?.app === "TilawaNow" ? json.data : json);
      if (!incoming.totalAyahsRead && !incoming.readingHistory.length && !incoming.marks.length && !incoming.khatmah) {
        throw new Error("empty");
      }
      replaceUserData(mergeUserData(getUserData(), incoming));
      toast.success("Backup restored", { description: "It was combined with what's already on this device." });
    } catch {
      toast.error("That file isn't a TilawaNow backup.");
    }
  };

  const stats = [
    [data.totalAyahsRead.toLocaleString(), "ayahs read"],
    [Object.keys(data.dailyActivity).length.toLocaleString(), "active days"],
    [data.marks.length.toLocaleString(), "marks"],
  ];

  return (
    <div className="space-y-6">
      <section className={panelClass}>
        <h3 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <User className="h-4 w-4 text-muted-foreground" /> Your name
        </h3>
        <p className="text-sm text-muted-foreground">Used to greet you. It stays on this device.</p>
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); saveName(); }}>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={saveName}
            placeholder="Your name"
            aria-label="Your name"
            maxLength={80}
            className="rounded-xl"
          />
          <Button type="submit" variant="outline">Save</Button>
        </form>
      </section>

      <section className={panelClass}>
        <h3 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <HardDrive className="h-4 w-4 text-muted-foreground" /> Saved on this device
        </h3>
        <p className="text-sm text-muted-foreground">
          There are no accounts. Your progress, marks and Khatmah are saved in this browser only.
          Clearing your browser data removes them, so download a backup now and then.
        </p>
        <ul className="grid grid-cols-3 gap-3 text-sm">
          {stats.map(([value, label]) => (
            <li key={label} className="rounded-xl bg-muted px-3 py-2">
              <p className="font-semibold tabular-nums">{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </li>
          ))}
        </ul>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="secondary" className="flex-1 gap-2 rounded-full" onClick={downloadBackup}>
            <Download className="w-4 h-4" /> Download backup
          </Button>
          <Button variant="secondary" className="flex-1 gap-2 rounded-full" onClick={() => fileInput.current?.click()}>
            <Upload className="w-4 h-4" /> Restore from backup
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void restoreBackup(file);
              event.target.value = "";
            }}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          To use another phone or computer, download a backup here and restore it there.
        </p>
      </section>

      <section className={panelClass}>
        <h3 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <UserRoundCheck className="h-4 w-4 text-muted-foreground" /> Had an account before?
        </h3>
        <p className="text-sm text-muted-foreground">Copy what your old TilawaNow account saved to this device.</p>
        <Button asChild variant="secondary" className="w-full rounded-full sm:w-auto">
          <Link href="/import">Bring my data to this device</Link>
        </Button>
      </section>

      <section className={panelClass}>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="w-full gap-2 rounded-full text-destructive hover:text-destructive sm:w-auto">
              <Trash2 className="w-4 h-4" /> Clear all my data
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Clear all your data?</AlertDialogTitle>
              <AlertDialogDescription>
                This deletes your reading progress, streak, marks, Khatmah and name from this device. It can&apos;t be undone unless you have a backup.
                Downloaded surahs are kept; remove them from Downloads.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  replaceUserData(emptyUserData());
                  toast.success("Your data was cleared from this device");
                }}
              >
                Clear everything
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </div>
  );
}
