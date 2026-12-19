"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, BookOpen, Download, Github, Headphones, HandHeart, Lightbulb, Mail, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSmartBack } from "@/hooks/use-smart-back";
import { AVAILABLE_RECITERS } from "@/lib/quran-api";

const FEATURES: { icon: LucideIcon; title: string; body: string; href: string }[] = [
  {
    icon: Headphones,
    title: "Listen",
    body: `Whole surahs from ${AVAILABLE_RECITERS.length} reciters, each with a channel you can follow. Queue surahs, save playlists, and keep listening with the screen off.`,
    href: "/reciters",
  },
  {
    icon: BookOpen,
    title: "Read",
    body: "Verse by verse with a translation and the meaning of each word, or the Mushaf pages as they are printed. The word being recited is highlighted as you listen.",
    href: "/read",
  },
  {
    icon: Download,
    title: "Take it offline",
    body: "Download a surah's text, translation and recitation to this browser, then read and listen without a connection.",
    href: "/downloads",
  },
  {
    icon: Lightbulb,
    title: "Understand",
    body: "Tafsir for every verse, short explanations of each surah, and an AI assistant for questions as you read.",
    href: "/explained/1",
  },
  {
    icon: Target,
    title: "Keep going",
    body: "Pick up where you stopped, mark verses to come back to, and track a khatmah and your daily streak.",
    href: "/dashboard",
  },
];

export default function AboutPage() {
  const handleBack = useSmartBack("/");

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-4 md:px-8 md:pb-20 md:pt-10">
      <button type="button" onClick={handleBack} className="-ml-2 mb-6 inline-flex items-center gap-2 rounded-full px-2 py-1.5 text-sm text-muted-foreground hover:text-foreground md:hidden">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <header className="border-b border-border pb-10 text-center">
        <p dir="rtl" lang="ar" aria-hidden className="font-calligraphy text-6xl leading-[1.6] text-foreground md:text-7xl">تلاوة</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground md:text-4xl">About TilawaNow</h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
          A free place to listen to the Qur&rsquo;an, read it and understand it. No ads, no accounts, nothing to pay for.
        </p>
      </header>

      <section aria-labelledby="features" className="py-10">
        <h2 id="features" className="text-lg font-semibold text-foreground">What you can do</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, body, href }) => (
            <li key={title}>
              <Link href={href} className="flex h-full gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted"><Icon className="h-5 w-5" /></span>
                <span>
                  <span className="block font-medium text-foreground">{title}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{body}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-10 border-t border-border py-10 text-[15px] leading-relaxed text-muted-foreground">
        <section aria-labelledby="data">
          <h2 id="data" className="text-lg font-semibold text-foreground">Your data stays with you</h2>
          <p className="mt-3">
            There is nothing to sign up for. Your progress, marks, playlists and downloads are kept in this browser, on this device.
            You can back them up or clear them in <Link href="/settings#data" className="text-foreground underline underline-offset-4">Settings</Link>.
            We count page views with Vercel Web Analytics, which uses no cookies and doesn&rsquo;t identify you. The{" "}
            <Link href="/privacy" className="text-foreground underline underline-offset-4">privacy policy</Link> has the details.
          </p>
        </section>

        <section aria-labelledby="sources">
          <h2 id="sources" className="text-lg font-semibold text-foreground">Where the text and audio come from</h2>
          <p className="mt-3">
            The Qur&rsquo;an text, translations, tafsir, recitations and Mushaf page fonts come from{" "}
            <a href="https://quran.com" target="_blank" rel="noopener noreferrer" className="text-foreground underline underline-offset-4">Quran.com</a>{" "}
            and the Quran Foundation, and are shown without changes. Translations and tafsir are credited to their authors in the reader.
          </p>
          <p className="mt-3">
            The AI assistant and surah explanations are written by AI models through Puter. They can be wrong, and they are no
            substitute for a qualified scholar. Please check anything important with one.
          </p>
        </section>

        <section aria-labelledby="who">
          <h2 id="who" className="text-lg font-semibold text-foreground">Who makes it</h2>
          <p className="mt-3">
            TilawaNow is built independently by Muhammed Risvan. It&rsquo;s open source under the GNU Affero General Public
            License (AGPL-3.0): anyone can read the code, suggest changes, report a problem or run their own copy, as long as
            what they share stays open too.
          </p>
        </section>
      </div>

      <section aria-labelledby="help-out" className="rounded-2xl border border-border bg-card p-6 md:p-8">
        <h2 id="help-out" className="text-lg font-semibold text-foreground">Help it grow</h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Report a bug, suggest a feature or send code on GitHub. Donations pay for hosting, so the app stays fast and free for everyone.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button asChild className="rounded-full">
            <a href="https://github.com/risvandev/TilawaNow" target="_blank" rel="noopener noreferrer"><Github className="h-4 w-4" /> View the code</a>
          </Button>
          <Button asChild variant="secondary" className="rounded-full"><Link href="/donate"><HandHeart className="h-4 w-4" /> Donate</Link></Button>
          <Button asChild variant="secondary" className="rounded-full"><Link href="/contact"><Mail className="h-4 w-4" /> Contact</Link></Button>
        </div>
      </section>
    </div>
  );
}
