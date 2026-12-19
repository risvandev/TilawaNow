"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowLeft, Check, Copy, Github, Mail, MessageCircle, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSmartBack } from "@/hooks/use-smart-back";

const EMAIL = "risvandev@gmail.com";
const WHATSAPP_DISPLAY = "+91 88484 60715";
const WHATSAPP_LINK = "https://wa.me/918848460715";

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`${label} copied`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(`Couldn't copy. Select the ${label.toLowerCase()} and copy it yourself.`);
    }
  };
  return (
    <Button variant="ghost" size="icon" className="shrink-0 rounded-full" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
    </Button>
  );
}

function Channel({ icon, label, value, action, copyLabel, note }: { icon: ReactNode; label: string; value: string; action: ReactNode; copyLabel: string; note: string }) {
  return (
    <li className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="flex min-w-0 items-start gap-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted">{icon}</span>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <div className="flex items-center gap-1">
            <p className="select-all break-all text-lg font-medium text-foreground tabular-nums">{value}</p>
            <CopyButton value={value} label={copyLabel} />
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>
        </div>
      </div>
      <div className="shrink-0">{action}</div>
    </li>
  );
}

export default function ContactPage() {
  const handleBack = useSmartBack("/");

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-4 md:px-8 md:pb-20 md:pt-10">
      <button type="button" onClick={handleBack} className="-ml-2 mb-6 inline-flex items-center gap-2 rounded-full px-2 py-1.5 text-sm text-muted-foreground hover:text-foreground md:hidden">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">Contact</h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">
          Questions, a bug, an idea, or a correction to the text: write by email or message on WhatsApp. Messages go
          straight to Muhammed Risvan, who builds TilawaNow.
        </p>
      </header>

      <ul className="mt-8 divide-y divide-border rounded-2xl border border-border bg-card">
        <Channel
          icon={<Mail className="h-5 w-5" />}
          label="Email"
          value={EMAIL}
          copyLabel="Email address"
          note="Best for longer messages and screenshots."
          action={<Button asChild className="w-full rounded-full sm:w-auto"><a href={`mailto:${EMAIL}?subject=${encodeURIComponent("TilawaNow")}`}>Write an email</a></Button>}
        />
        <Channel
          icon={<MessageCircle className="h-5 w-5" />}
          label="WhatsApp"
          value={WHATSAPP_DISPLAY}
          copyLabel="Number"
          note="Good for quick questions."
          action={<Button asChild variant="secondary" className="w-full rounded-full sm:w-auto"><a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer">Message on WhatsApp</a></Button>}
        />
      </ul>

      <section aria-labelledby="tips" className="mt-12">
        <h2 id="tips" className="text-lg font-semibold text-foreground">Reporting a problem?</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Say which surah and verse you were on, what you expected and what happened instead, and the device and browser
          you use. A screenshot helps a lot.
        </p>
      </section>

      <section aria-labelledby="elsewhere" className="mt-12">
        <h2 id="elsewhere" className="text-lg font-semibold text-foreground">Other ways to get help</h2>
        <ul className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            { href: "/help", icon: Sparkles, title: "Help", body: "Ask the in-app assistant how something works.", external: false },
            { href: "https://chat.whatsapp.com/Hhd9xE0gFqFEOciGGq6QxS", icon: Users, title: "Community group", body: "Ask other people who use TilawaNow.", external: true },
            { href: "https://github.com/risvandev/TilawaNow/issues", icon: Github, title: "GitHub issues", body: "Report bugs and follow fixes in public.", external: true },
          ].map(({ href, icon: Icon, title, body, external }) => {
            const inner = (
              <>
                <Icon className="h-5 w-5 text-muted-foreground" />
                <span className="mt-3 block font-medium text-foreground">{title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{body}</span>
              </>
            );
            const className = "block h-full rounded-2xl border border-border p-4 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
            return (
              <li key={href}>
                {external
                  ? <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{inner}</a>
                  : <Link href={href} className={className}>{inner}</Link>}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
