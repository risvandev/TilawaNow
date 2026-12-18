"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { hasLegacySession, isImportPending } from "@/lib/user-data/legacy-account";

const DISMISSED_KEY = "tilawa_import_prompt_dismissed";

/**
 * Temporary, for the move away from accounts. Offers people who are still
 * signed in to an old account to copy its data to this device, and returns
 * people to /import if sign-in sent them back to another page.
 */
export function LegacyImportPrompt() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const { search, hash } = window.location;
    const returningFromSignIn = /[?&]code=/.test(search) || /access_token=|error_description=/.test(hash);
    if (returningFromSignIn && isImportPending() && pathname !== "/import") {
      window.location.replace(`/import${search}${hash}`);
      return;
    }
    setShow(pathname !== "/import" && hasLegacySession() && localStorage.getItem(DISMISSED_KEY) !== "1");
  }, [pathname]);

  if (!show) return null;

  return (
    <div role="region" aria-label="Bring your data to this device" className="fixed z-[90] bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md rounded-2xl border border-white/10 bg-card/95 backdrop-blur-xl shadow-2xl p-4 flex items-start gap-3">
      <div className="flex-1 text-sm">
        <p className="font-medium">TilawaNow no longer needs an account</p>
        <p className="text-muted-foreground mt-0.5">Copy your saved progress, marks and Khatmah to this device.</p>
        <Link href="/import" className="inline-block mt-2 font-semibold text-primary hover:underline">Bring my data to this device</Link>
      </div>
      <button
        type="button"
        aria-label="Dismiss"
        className="text-muted-foreground hover:text-foreground p-1 -m-1"
        onClick={() => {
          localStorage.setItem(DISMISSED_KEY, "1");
          setShow(false);
        }}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
