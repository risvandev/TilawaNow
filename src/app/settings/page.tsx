"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { ArrowLeft, ChevronDown, Download, HandHeart, HelpCircle, Info, Instagram, Loader2, Mail, Minus, Play, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { YourDataPanel } from "@/components/settings/YourDataPanel";
import { AVAILABLE_RECITERS, AVAILABLE_TRANSLATIONS, AVAILABLE_WBW_LANGUAGES, getPreferredReciterId, setPreferredReciterId } from "@/lib/quran-api";
import { useSmartBack } from "@/hooks/use-smart-back";
import { cn } from "@/lib/utils";

/** Keep in step with the reader's text sizes. */
const TEXT_SIZES = [0.85, 1, 1.15, 1.3, 1.5];

const SCRIPTS = [
  { value: "text_uthmani", label: "Uthmani" },
  { value: "text_uthmani_tajweed", label: "Uthmani with tajweed colours" },
  { value: "text_indopak", label: "IndoPak" },
  { value: "text_imlaei", label: "Simple (Imla'i)" },
];

const TAFSIRS = [
  { value: "169", label: "Ibn Kathir, English" },
  { value: "164", label: "Ibn Kathir, Urdu" },
  { value: "14", label: "Ibn Kathir, Arabic" },
  { value: "16", label: "Al-Jalalayn, Arabic" },
  { value: "91", label: "Al-Waseet, Arabic" },
];

const SECTIONS = [
  { id: "appearance", label: "Appearance" },
  { id: "reading", label: "Reading" },
  { id: "listening", label: "Listening" },
  { id: "data", label: "Your data" },
  { id: "community", label: "Community" },
  { id: "support", label: "Support" },
] as const;

/** Old links used ?tab=general|reading|community|profile. */
const OLD_TABS: Record<string, string> = { general: "appearance", reading: "reading", community: "community", profile: "data" };

function readPref(key: string, fallback: string) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
function savePref(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage full or blocked */ }
}

/** A setting stored in localStorage, read after mount so the server render matches. */
function usePref(key: string, fallback: string) {
  const [value, setValue] = useState(fallback);
  useEffect(() => setValue(readPref(key, fallback)), [key, fallback]);
  const set = (next: string) => { setValue(next); savePref(key, next); };
  return [value, set] as const;
}

function Row({ title, description, children, htmlFor }: { title: string; description?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">{title}</label>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Group({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border rounded-2xl border border-border bg-card">{children}</div>;
}

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <h2 id={`${id}-title`} className="text-lg font-semibold text-foreground">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full bg-muted p-1">
      {options.map((option) => (
        <button key={option.value} type="button" role="radio" aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn("rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === option.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A native select: it opens the system list in place, never locks or moves
 * the page, and uses the phone's own picker on mobile.
 */
function NativeSelect({ id, value, onChange, children, className }: { id: string; value: string; onChange: (value: string) => void; children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative w-full sm:w-64", className)}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full cursor-pointer appearance-none truncate rounded-xl border border-input bg-background pl-3 pr-9 text-sm text-foreground transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

export default function SettingsPage() {
  const handleBack = useSmartBack("/");
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState<string>("appearance");

  const [nightMode, setNightModePref] = usePref("nightMode", "false");
  const [readerMode, setReaderMode] = usePref("readerMode", "verses");
  const [textSize, setTextSize] = usePref("readerTextSize", "1");
  const [showTranslation, setShowTranslation] = usePref("readerShowTranslation", "true");
  const [wordMeanings, setWordMeanings] = usePref("readerWordMeanings", "true");
  const [transliteration, setTransliteration] = usePref("showTransliteration", "true");
  const [spread, setSpread] = usePref("readerSpread", "true");
  const [script, setScript] = usePref("quranScript", "text_uthmani");
  const [translation, setTranslation] = usePref("quranTranslation", "20");
  const [wbwLanguage, setWbwLanguage] = usePref("wbwLanguage", "en");
  const [tafsir, setTafsir] = usePref("tafsirId", "169");
  const [reciterId, setReciterId] = useState(7);

  useEffect(() => {
    setMounted(true);
    setReciterId(getPreferredReciterId());
    // Jump to a section from an old ?tab= link or a #hash.
    const params = new URLSearchParams(window.location.search);
    const target = OLD_TABS[params.get("tab") ?? ""] ?? window.location.hash.slice(1);
    if (target && SECTIONS.some((s) => s.id === target)) {
      requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView());
    }
  }, []);

  // Highlight the section being read in the side list.
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (visible) setActive(visible.target.id);
    }, { rootMargin: "-20% 0px -70% 0px" });
    SECTIONS.forEach((s) => { const el = document.getElementById(s.id); if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, []);

  const setNightMode = (on: boolean) => {
    setNightModePref(String(on));
    document.body.classList.toggle("night-mode", on);
  };

  const sizeIndex = Math.min(TEXT_SIZES.length - 1, Math.max(0, Number(textSize) || 0));
  const translationsByLanguage = AVAILABLE_TRANSLATIONS.reduce<Record<string, typeof AVAILABLE_TRANSLATIONS>>((groups, t) => {
    (groups[t.language] ??= []).push(t);
    return groups;
  }, {});

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-4 md:px-8 md:pb-16 md:pt-8">
      <button type="button" onClick={handleBack} className="-ml-2 mb-4 inline-flex items-center gap-2 rounded-full px-2 py-1.5 text-sm text-muted-foreground hover:text-foreground md:hidden">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Saved in this browser. Changes apply right away.</p>
      </header>

      <div className="md:grid md:grid-cols-[180px_1fr] md:gap-10">
        <nav aria-label="Settings sections" className="sticky top-14 z-10 -mx-4 mb-6 overflow-x-auto border-b border-border bg-background px-4 py-2 md:top-20 md:mx-0 md:mb-0 md:self-start md:border-0 md:bg-transparent md:p-0">
          <ul className="flex gap-1 md:flex-col">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined}
                  onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth" }); history.replaceState(null, "", `#${s.id}`); setActive(s.id); }}
                  className={cn("block whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors md:rounded-lg",
                    active === s.id ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-12">
          <Section id="appearance" title="Appearance">
            <Group>
              <Row title="Theme" description="System follows your device.">
                {mounted ? (
                  <Segmented label="Theme" value={(theme ?? "system") as "system" | "light" | "dark"} onChange={setTheme}
                    options={[{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
                ) : <div className="h-9 w-56 rounded-full bg-muted" />}
              </Row>
              <Row title="Night mode" description="A warm tint that's easier on the eyes at night." htmlFor="night-mode">
                <Switch id="night-mode" checked={nightMode === "true"} onCheckedChange={setNightMode} />
              </Row>
            </Group>
          </Section>

          <Section id="reading" title="Reading" description="How surahs open in the reader. The reader's own menu changes these too.">
            <Group>
              <Row title="Open surahs in" description="Verse by verse shows the translation; Mushaf shows the printed pages.">
                <Segmented label="Open surahs in" value={readerMode === "mushaf" ? "mushaf" : "verses"} onChange={setReaderMode}
                  options={[{ value: "verses", label: "Verse by verse" }, { value: "mushaf", label: "Mushaf" }]} />
              </Row>
              <Row title="Text size">
                <div className="inline-flex items-center gap-1 rounded-full bg-muted p-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" aria-label="Smaller text" disabled={sizeIndex === 0} onClick={() => setTextSize(String(sizeIndex - 1))}><Minus className="h-4 w-4" /></Button>
                  <span className="w-12 text-center text-sm tabular-nums" aria-live="polite">{Math.round(TEXT_SIZES[sizeIndex] * 100)}%</span>
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" aria-label="Larger text" disabled={sizeIndex === TEXT_SIZES.length - 1} onClick={() => setTextSize(String(sizeIndex + 1))}><Plus className="h-4 w-4" /></Button>
                </div>
              </Row>
              <Row title="Arabic script" htmlFor="script">
                <NativeSelect id="script" value={script} onChange={setScript}>
                  {SCRIPTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </NativeSelect>
              </Row>
              <Row title="Two pages side by side" description="In Mushaf, on wide screens, like an open book." htmlFor="spread">
                <Switch id="spread" checked={spread !== "false"} onCheckedChange={(on) => setSpread(String(on))} />
              </Row>
            </Group>

            <Group>
              <Row title="Show translation" description="Under each verse in Verse by verse." htmlFor="show-translation">
                <Switch id="show-translation" checked={showTranslation !== "false"} onCheckedChange={(on) => setShowTranslation(String(on))} />
              </Row>
              <Row title="Translation" htmlFor="translation">
                <NativeSelect id="translation" value={translation} onChange={setTranslation}>
                  {Object.entries(translationsByLanguage).map(([language, items]) => (
                    <optgroup key={language} label={language}>
                      {items.map((t) => <option key={t.id} value={String(t.id)}>{t.name}</option>)}
                    </optgroup>
                  ))}
                </NativeSelect>
              </Row>
              <Row title="Tafsir" description="Opened from a verse's tafsir button." htmlFor="tafsir">
                <NativeSelect id="tafsir" value={tafsir} onChange={setTafsir}>
                  {TAFSIRS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </NativeSelect>
              </Row>
            </Group>

            <Group>
              <Row title="Word meanings" description="Point at an Arabic word to see what it means." htmlFor="word-meanings">
                <Switch id="word-meanings" checked={wordMeanings !== "false"} onCheckedChange={(on) => setWordMeanings(String(on))} />
              </Row>
              <Row title="Meanings in" htmlFor="wbw">
                <NativeSelect id="wbw" value={wbwLanguage} onChange={setWbwLanguage}>
                  {AVAILABLE_WBW_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
                </NativeSelect>
              </Row>
              <Row title="Pronunciation" description="Show how each word sounds, with its meaning." htmlFor="transliteration">
                <Switch id="transliteration" checked={transliteration !== "false"} onCheckedChange={(on) => setTransliteration(String(on))} />
              </Row>
            </Group>
          </Section>

          <Section id="listening" title="Listening">
            <Group>
              <Row title="Reciter" description="Used for surahs, verses and downloads. Husary and AbdulBaset follow along word by word best." htmlFor="reciter">
                <ReciterPicker value={reciterId} onChange={(id) => { setReciterId(id); setPreferredReciterId(id); }} />
              </Row>
              <Row title="Downloads" description="Surahs saved for listening and reading offline.">
                <Button asChild variant="secondary" className="rounded-full"><Link href="/downloads"><Download className="h-4 w-4" /> Manage downloads</Link></Button>
              </Row>
              <Row title="Reciter channels" description="Follow reciters to see them on your home page.">
                <Button asChild variant="secondary" className="rounded-full"><Link href="/reciters">Browse reciters</Link></Button>
              </Row>
            </Group>
          </Section>

          <Section id="data" title="Your data">
            <YourDataPanel />
          </Section>

          <Section id="community" title="Community">
            <Group>
              <Row title="TilawaNow family on WhatsApp" description="Share reflections and support each other.">
                <Button asChild variant="secondary" className="rounded-full">
                  <a href="https://chat.whatsapp.com/Hhd9xE0gFqFEOciGGq6QxS" target="_blank" rel="noopener noreferrer">Join the group</a>
                </Button>
              </Row>
              <Row title="Instagram" description="Daily verses as images.">
                <Button asChild variant="secondary" className="rounded-full">
                  <a href="https://www.instagram.com/tilawanow/" target="_blank" rel="noopener noreferrer"><Instagram className="h-4 w-4" /> Follow @tilawanow</a>
                </Button>
              </Row>
            </Group>
          </Section>

          <Section id="support" title="Support">
            <Group>
              <Row title="Support TilawaNow" description="It's free, with no ads or accounts. Donations pay for hosting and new features.">
                <Button asChild className="rounded-full"><Link href="/donate"><HandHeart className="h-4 w-4" /> Donate</Link></Button>
              </Row>
              <nav aria-label="More" className="grid grid-cols-2 gap-1 p-2 sm:grid-cols-4">
                {[
                  { href: "/help", label: "Help", icon: HelpCircle },
                  { href: "/contact", label: "Contact", icon: Mail },
                  { href: "/about", label: "About", icon: Info },
                  { href: "/privacy", label: "Privacy", icon: null },
                ].map(({ href, label, icon: Icon }) => (
                  <Link key={href} href={href} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
                    {Icon && <Icon className="h-4 w-4" />}{label}
                  </Link>
                ))}
              </nav>
            </Group>
          </Section>
        </div>
      </div>
    </div>
  );
}

function ReciterPicker({ value, onChange }: { value: number; onChange: (id: number) => void }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");

  const stop = () => { audio.current?.pause(); audio.current = null; setState("idle"); };
  useEffect(() => stop, []);
  useEffect(() => { stop(); }, [value]);

  const preview = async () => {
    if (state !== "idle") return stop();
    setState("loading");
    try {
      const response = await fetch(`https://api.quran.com/api/v4/recitations/${value}/by_ayah/1:1`);
      const url: string | undefined = (await response.json()).audio_files?.[0]?.url;
      if (!url) throw new Error("No audio");
      const element = new Audio(url.startsWith("http") ? url : `https://verses.quran.com/${url}`);
      audio.current = element;
      element.addEventListener("ended", () => setState("idle"));
      await element.play();
      setState("playing");
    } catch {
      setState("idle");
      toast.error("Couldn't play a sample. Check your connection and try again.");
    }
  };

  return (
    <div className="flex w-full gap-2 sm:w-auto">
      <NativeSelect id="reciter" value={String(value)} onChange={(v) => onChange(Number(v))} className="flex-1">
        {AVAILABLE_RECITERS.map((r) => <option key={r.id} value={String(r.id)}>{r.name.replace(" (Default)", "")}</option>)}
      </NativeSelect>
      <Button variant="secondary" size="icon" className="shrink-0 rounded-full" onClick={preview}
        aria-label={state === "idle" ? "Play a sample" : "Stop the sample"}>
        {state === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : state === "playing" ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="h-4 w-4" />}
      </Button>
    </div>
  );
}
