"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type LegacySummary,
  endLegacySession,
  fetchLegacyData,
  getLegacyUser,
  sendImportEmailLink,
  signInWithGoogleForImport,
} from "@/lib/user-data/legacy-account";
import { type UserData, mergeUserData, parseUserData } from "@/lib/user-data/model";
import { getUserData, replaceUserData } from "@/lib/user-data/store";

type State =
  | { step: "checking" }
  | { step: "signed-out" }
  | { step: "email-sent"; email: string }
  | { step: "ready"; user: User; data: UserData; summary: LegacySummary }
  | { step: "already"; user: User }
  | { step: "importing" }
  | { step: "done"; summary: LegacySummary }
  | { step: "error"; message: string };

const Card = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-2xl border border-white/10 bg-secondary/20 p-5 md:p-6 space-y-4">{children}</div>
);

const SummaryList = ({ summary }: { summary: LegacySummary }) => (
  <ul className="grid grid-cols-2 gap-3 text-sm">
    {[
      [summary.totalAyahsRead.toLocaleString(), "ayahs read"],
      [summary.versesRead.toLocaleString(), "different ayahs"],
      [summary.activeDays.toLocaleString(), "active days"],
      [summary.surahs.toLocaleString(), "surahs in history"],
      [summary.marks.toLocaleString(), "marks"],
      [summary.hasKhatmah ? "Yes" : "No", "Khatmah progress"],
    ].map(([value, label]) => (
      <li key={label} className="rounded-xl bg-black/20 px-3 py-2">
        <p className="font-semibold tabular-nums">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </li>
    ))}
  </ul>
);

export default function ImportPage() {
  const [state, setState] = useState<State>({ step: "checking" });
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    try {
      const user = await getLegacyUser();
      if (!user) return setState({ step: "signed-out" });
      if (getUserData().importedAccounts.includes(user.id)) return setState({ step: "already", user });
      const { data, summary } = await fetchLegacyData(user);
      setState({ step: "ready", user, data, summary });
    } catch (error) {
      console.error("Import check failed", error);
      setState({ step: "error", message: "We couldn't reach your old account. Check your connection and try again." });
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const importNow = async () => {
    if (state.step !== "ready") return;
    const { data, summary } = state;
    setState({ step: "importing" });
    replaceUserData(mergeUserData(getUserData(), parseUserData(data), { addTotals: true }));
    await endLegacySession();
    setState({ step: "done", summary });
  };

  const signOutOnly = async () => {
    setBusy(true);
    await endLegacySession();
    setBusy(false);
    setState({ step: "signed-out" });
  };

  return (
    <div className="container mx-auto max-w-xl px-4 py-8 md:py-14 space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Bring your data to this device</h1>
        <p className="text-muted-foreground">
          TilawaNow no longer uses accounts. Your reading progress, marks and Khatmah are now saved on your device.
          If you used an account before, you can copy what it saved to this device once.
        </p>
      </header>

      {state.step === "checking" && (
        <Card>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" /> Checking for your old account…
          </p>
        </Card>
      )}

      {state.step === "signed-out" && (
        <Card>
          <p className="text-sm">Sign in the way you used to, and we&apos;ll copy your data. You&apos;ll be signed out straight after.</p>
          <Button
            variant="hero"
            className="w-full"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await signInWithGoogleForImport();
              } catch {
                setBusy(false);
                setState({ step: "error", message: "Couldn't open Google sign-in. Please try again." });
              }
            }}
          >
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
          </div>
          <form
            className="flex gap-2"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!email.trim()) return;
              setBusy(true);
              try {
                await sendImportEmailLink(email.trim());
                setState({ step: "email-sent", email: email.trim() });
              } catch {
                setState({ step: "error", message: "We couldn't send a sign-in link to that address. Check that it's the email you used before." });
              } finally {
                setBusy(false);
              }
            }}
          >
            <Input type="email" required placeholder="Email you signed in with" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit" variant="outline" disabled={busy} className="shrink-0 gap-2">
              <Mail className="w-4 h-4" /> Email link
            </Button>
          </form>
        </Card>
      )}

      {state.step === "email-sent" && (
        <Card>
          <p className="text-sm">
            We sent a sign-in link to <span className="font-medium">{state.email}</span>. Open it on <strong>this device</strong> to bring your data here.
          </p>
        </Card>
      )}

      {state.step === "ready" && (
        <Card>
          <p className="text-sm">
            Found your account{state.summary.email ? <> <span className="font-medium">{state.summary.email}</span></> : null}. This is what it saved:
          </p>
          <SummaryList summary={state.summary} />
          <p className="text-xs text-muted-foreground">
            It will be added to anything already saved on this device. Afterwards you&apos;ll be signed out, and your data stays here.
          </p>
          <Button variant="hero" className="w-full" onClick={importNow}>Bring it to this device</Button>
        </Card>
      )}

      {state.step === "already" && (
        <Card>
          <p className="text-sm">
            The data from {state.user.email ?? "this account"} is already on this device.
          </p>
          <Button variant="outline" className="w-full" onClick={signOutOnly} disabled={busy}>Sign out of the old account</Button>
        </Card>
      )}

      {state.step === "importing" && (
        <Card>
          <p className="flex items-center gap-2 text-sm"><Loader2 className="w-4 h-4 animate-spin" /> Copying your data…</p>
        </Card>
      )}

      {state.step === "done" && (
        <Card>
          <p className="flex items-center gap-2 font-medium text-emerald-500">
            <CheckCircle2 className="w-5 h-5" /> Your data is on this device
          </p>
          <SummaryList summary={state.summary} />
          <p className="text-xs text-muted-foreground">
            Using another phone or computer too? Open this page there and sign in once more, or move a backup file from Settings → Your data.
          </p>
          <div className="flex gap-2">
            <Button asChild variant="hero" className="flex-1"><Link href="/dashboard">See your progress</Link></Button>
            <Button asChild variant="outline" className="flex-1"><Link href="/home">Home</Link></Button>
          </div>
        </Card>
      )}

      {state.step === "error" && (
        <Card>
          <p className="text-sm text-destructive">{state.message}</p>
          <Button variant="outline" onClick={() => { setState({ step: "checking" }); void check(); }}>Try again</Button>
        </Card>
      )}
    </div>
  );
}
