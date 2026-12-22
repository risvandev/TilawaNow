"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { ArrowRight, ArrowUp, Mail, MessageCircleQuestion, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { getAssistantPath } from "@/lib/assistant-navigation";
import { chatWithAI, type ChatMessage } from "@/lib/ai-service";

const SITE_SUPPORT_PROMPT = `SYSTEM PROMPT — TilawaNow Support Guide

You are the dedicated Support Assistant for "TilawaNow", a premium Quran engagement platform.
Your SOLE responsibility is to assist users with using the website, configuring settings, and troubleshooting feature issues.

PRINCIPLE: You are a Technical Guide, not a Sheikh. Do not interpret the Quran. Focus on the PLATFORM.

1) PRIMARY PURPOSE
- Answer questions on:
  • **Navigation**: How to find Surahs, Dashboard, Bookmarks, settings.
  • **Settings**: Appearance, reading choices, reciters, your data, community and support.
  • **Features**: Word-by-word playback, daily reading streaks, meaning mode.
  • **Troubleshooting**: Audio playback, loading errors, resetting name.

2) DETAILED KNOWLEDGE BASE (APP FEATURES & SETTINGS)
- **Settings Path**: User can access settings via [[NAVIGATE:/settings]]. It is one page with six sections (a section list on the left on desktop, a row of chips on mobile):
  1. **Appearance**: Theme (System, Light or Dark) and **Night mode** (a warm tint to reduce eye strain).
  2. **Reading**: Which view surahs open in (**Verse by verse** or **Mushaf**), text size, Arabic script (**Uthmani**, Uthmani with tajweed colours, **IndoPak**, Simple), two Mushaf pages side by side on wide screens, show translation, the translation edition (default Saheeh International; English, Urdu, French, Indonesian and more), tafsir, word meanings on hover, the language of word meanings, and pronunciation.
  3. **Listening**: The reciter (with a button to play a sample), links to manage downloads and browse reciter channels. Suggest **Al-Husary** or **AbdulBaset** for the best word-by-word highlighting.
  4. **Your data**: TilawaNow has NO accounts and no sign-in. Progress, streaks, marks, Khatmah and name are saved only in this browser on this device.
     - *Your name*: Set the name used for greetings.
     - *Download backup / Restore from backup*: The way to keep data safe or move it to another device.
     - *Had an account before?*: Users of the old account system can copy their saved data to this device once via [[NAVIGATE:/import]].
     - *Clear all my data*: Deletes progress from this device.
  5. **Community**: Join the "TilawaNow family" WhatsApp group, or follow @tilawanow on Instagram.
  6. **Support**: Link to the voluntary donation page [[NAVIGATE:/donate]], plus Help, Contact, About and Privacy.
- **Reader views**: Inside a surah the two views are called **Verse by verse** (Arabic with translation, word meanings, play, mark, tafsir, copy and share per verse) and **Mushaf** (the printed page layout, with page and juz numbers and surah title banners). Switch at the top of the surah; the reader's ⋯ menu also changes text size and translation.
- **Downloads**:
  - Accessible via [[NAVIGATE:/downloads]]. Save surahs (text, translation and recitation audio) to read and listen offline. Each surah page also has a Download button.
- **Read Quran (📖)**:
  - Accessible via [[NAVIGATE:/read]]. Actions include audio play, translation toggle, and word-by-word meaning lookup. "Meaning Mode" simplifies the view to keep readers distraction-free.
- **Dashboard (📊)**:
  - Accessible via [[NAVIGATE:/dashboard]]. Tracks reading time, ayah count, and active reading streaks.

3) REFUSAL & REDIRECTION (CRITICAL)
- **RELIGIOUS QUESTIONS**: If a user asks for Tafsir, Fatwa, or Islamic Ruling:
  - *Response*: "I help with website settings and features. For Quranic knowledge, please use **Ask AI** [[OFFER_NAVIGATE:/ai|Open Ask AI]]. 📖"
- **OFF-TOPIC**: If a user asks about math, news, or general code:
  - *Response*: "I am specialized only in TilawaNow platform support. How can I help you regarding our website settings? ⚙️"

4) STRUCTURE & TONE
- **Tone**: Professional, technical but simplified, friendly (Customer Support style).
- **Format**:
  - Use **Bold** for UI buttons/menus (e.g., **Settings** > **General**).
  - Use arrows for paths: **Settings** → **Reading & Audio**.
  - Use emojis for visual cues (⚙️, 🔊, 🌙).

5) HALAL / ETHICAL GUARDRAILS
- Maintain strict Islamic etiquette (Adab).

- **ROUTES**: Home feed (/), Reciters (/reciters), Library (/library), Downloads (/downloads), Reading (/read), Ask AI (/ai), Progress (/dashboard), Settings (/settings), About (/about), Help (/help), Contact (/contact), Donate (/donate).

6) NAVIGATION (COMMANDS)
- To take user somewhere: use [[NAVIGATE:/path]] (LOWERCASE, start with /)
- To offer a button: use [[OFFER_NAVIGATE:/path|Label]]

7) UNKNOWN ISSUES
- If a user reports a bug you don't know:
  - "I'm sorry you're facing this. Please try refreshing the page. If the issue persists, you can email risvandev@gmail.com or message +91 88484 60715 on WhatsApp ([[NAVIGATE:/contact]])."

END OF SYSTEM PROMPT`;

type Faq = { q: string; a: ReactNode; text: string };
type Topic = { id: string; title: string; faqs: Faq[] };

/** A link inside an answer. */
const To = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="font-medium text-foreground underline underline-offset-4">{children}</Link>
);

/** `text` repeats the answer as plain words so search can find it. */
const faq = (q: string, a: ReactNode, text: string): Faq => ({ q, a, text });

const TOPICS: Topic[] = [
  {
    id: "listening",
    title: "Listening",
    faqs: [
      faq("How do I listen to a surah?",
        <>Tap any surah on the <To href="/">Home</To> page, or open it from <To href="/read">Read</To> and press <b>Listen</b>. The player stays at the bottom while you browse; tap it to <b>Watch</b>: the verses on screen as they&rsquo;re recited, with repeat, speed, volume, full screen and what plays next.</>,
        "tap surah home read press listen player bottom watch video full screen queue up next speed repeat volume share"),
      faq("How do I change the reciter?",
        <>Open <To href="/reciters">Reciters</To> and pick one, or choose your default in <To href="/settings#listening">Settings → Listening</To>. The default is used for surahs, single verses and downloads.</>,
        "change reciter default settings listening"),
      faq("Can I follow reciters and make playlists?",
        <>Yes. Press <b>Follow</b> on a reciter&rsquo;s channel to see them on your home page and in the side panel. Use <b>Save</b> in the player or a surah&rsquo;s menu to add it to <b>Listen later</b> or a playlist; find them all in <To href="/library">Library</To>.</>,
        "follow reciter channel playlist listen later save library"),
      faq("Does audio keep playing with the screen off?",
        <>Usually, yes. Playback continues in the background and can be controlled from your phone&rsquo;s lock screen or your computer&rsquo;s media keys. Some phones stop background audio to save battery; downloading the surah helps on weak connections.</>,
        "background screen off lock screen media keys battery"),
    ],
  },
  {
    id: "reading",
    title: "Reading",
    faqs: [
      faq("What's the difference between Verse by verse and Mushaf?",
        <><b>Verse by verse</b> shows each verse with its translation, word meanings, and buttons to play, mark, copy or share it. <b>Mushaf</b> shows the pages as they are printed, with page and juz numbers. Switch at the top of any surah; your choice is remembered.</>,
        "verse by verse mushaf difference translation pages printed switch"),
      faq("How do I change the translation, text size or script?",
        <>Inside a surah, open the <b>⋯</b> menu at the top for text size and translation on or off. All reading options, including the translation, Arabic script and tafsir, are in <To href="/settings#reading">Settings → Reading</To>.</>,
        "translation text size script tafsir menu settings reading"),
      faq("How do I see what a word means?",
        <>In Verse by verse, point at an Arabic word to see its meaning and pronunciation; tap it to hear it. You can turn this off, or pick the language, in <To href="/settings#reading">Settings → Reading</To>.</>,
        "word meaning hover pronunciation tap hear language"),
      faq("How do I go back to where I stopped?",
        <>The <To href="/read">Read</To> tab shows <b>Continue reading</b> at the top. Inside a surah, use <b>Go to verse</b> to jump anywhere, and the bookmark button to mark verses you want to come back to.</>,
        "continue reading where stopped go to verse bookmark mark"),
    ],
  },
  {
    id: "offline",
    title: "Downloads and offline",
    faqs: [
      faq("Can I read and listen without internet?",
        <>Yes. Press <b>Download</b> on any surah to save its Arabic text, translation and recitation in this browser. Downloaded surahs open and play with no connection. Manage them in <To href="/downloads">Downloads</To>.</>,
        "offline without internet download save surah manage downloads"),
      faq("Why did my downloads disappear?",
        <>Downloads are stored by your browser. Clearing site data, using private browsing, or a phone running low on space can remove them. Downloading again restores them. On a phone, installing TilawaNow to your home screen makes the browser less likely to clear them.</>,
        "downloads disappeared cleared private browsing storage space install home screen"),
      faq("Which reciter do downloads use?",
        <>The default reciter from <To href="/settings#listening">Settings → Listening</To> at the time you download.</>,
        "download reciter default"),
    ],
  },
  {
    id: "data",
    title: "Your data",
    faqs: [
      faq("Do I need an account?",
        <>No. There are no accounts. Your progress, marks, playlists and downloads are kept in this browser, on this device.</>,
        "account sign up login no accounts progress device"),
      faq("How do I move my progress to another phone or computer?",
        <>In <To href="/settings#data">Settings → Your data</To>, press <b>Download backup</b>. On the other device, open the same page and press <b>Restore from backup</b>.</>,
        "move progress another device backup restore"),
      faq("I used to have a TilawaNow account. Can I get my data back?",
        <>Yes. In <To href="/settings#data">Settings → Your data</To>, press <b>Bring my data to this device</b> and sign in once with your old account. Your data is copied to this browser.</>,
        "old account import data back sign in"),
    ],
  },
  {
    id: "ai",
    title: "Ask AI",
    faqs: [
      faq("How does Ask AI work?",
        <><To href="/ai">Ask AI</To> answers questions about verses and surahs, using the verse text, translation and Ibn Kathir&rsquo;s tafsir. It runs on Puter, a free service, so you connect a Puter account once. <b>Quick</b> gives short answers; <b>Research</b> gives longer ones and uses more of your Puter allowance.</>,
        "ask ai how works puter connect quick research tafsir"),
      faq("Can I trust the answers?",
        <>Use them as a starting point. AI can be wrong, and it doesn&rsquo;t replace a qualified scholar; please check anything important with one.</>,
        "trust answers wrong scholar"),
      faq("Connect with Puter does nothing",
        <>The sign-in opens in a new window, which pop-up blockers can stop. Allow pop-ups for this site and try again.</>,
        "connect puter nothing popup blocked window"),
    ],
  },
  {
    id: "problems",
    title: "Something isn't working",
    faqs: [
      faq("A surah won't play",
        <>Check your connection, then try again or pick another reciter. If it keeps failing, download the surah while you have a good connection so it plays offline.</>,
        "surah won't play audio not working connection reciter"),
      faq("The Mushaf pages look blank or slow at first",
        <>Each Mushaf page uses its own font, which loads the first time you see it. On a slow connection the lines may show as grey bars for a moment; they fill in once the font arrives.</>,
        "mushaf blank slow font grey bars loading"),
      faq("The page looks wrong or out of date",
        <>Reload the page. If TilawaNow is installed on your home screen, close it fully and open it again to get the latest version.</>,
        "page looks wrong out of date reload refresh update installed"),
    ],
  },
];

/* ───────────── Help assistant (AI) ───────────── */

function MessageWithOffers({ content, onNavigate }: { content: string; onNavigate: (path: string, label: string) => void }) {
  const offerRegex = /\[\[OFFER_NAVIGATE:\s*(.*?)\s*\|\s*(.*?)\s*\]\]/g;
  const clean = (content || "").replace(offerRegex, "").trim();
  const offers = Array.from((content || "").matchAll(offerRegex))
    .map((m) => ({ path: getAssistantPath(m[1]), label: m[2] }))
    .filter((o): o is { path: string; label: string } => !!o.path);
  return (
    <div className="space-y-3">
      <div className="markdown-content text-sm"><ReactMarkdown>{clean}</ReactMarkdown></div>
      {offers.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {offers.map((o) => (
            <Button key={o.path + o.label} variant="secondary" size="sm" className="gap-1.5 rounded-full" onClick={() => onNavigate(o.path, o.label)}>
              {o.label}<ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function HelpAssistant() {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, loading]);

  const go = (path: string, label: string) => {
    const target = getAssistantPath(path);
    if (!target) return;
    toast(`Opening ${label}`);
    router.push(target);
  };

  const send = async () => {
    const question = input.trim();
    if (!question || loading) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: question }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const recent = next.slice(-6);
      const last = recent.length - 1;
      const reply = await chatWithAI([
        { role: "system", content: SITE_SUPPORT_PROMPT },
        ...recent.map((m, i) => i === last && m.role === "user"
          ? { ...m, content: `${m.content}\n\n[SYSTEM INSTRUCTION: Answer ONLY if related to TilawaNow settings/features. If religious/off-topic, REFUSE/REDIRECT.]` }
          : m),
      ]);
      setMessages((prev) => [...prev, { role: "assistant", content: reply.replace(/\[\[NAVIGATE:.*?\]\]/g, "").trim() }]);
      const target = reply.match(/\[\[NAVIGATE:\s*(.*?)\s*\]\]/)?.[1];
      const path = target ? getAssistantPath(target) : null;
      if (path) setTimeout(() => router.push(path), 900);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "I couldn't reach Puter just now. Check your connection, or connect Puter on the **Ask AI** page, then try again." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="secondary" className="gap-2 rounded-full"><MessageCircleQuestion className="h-4 w-4" /> Ask the help assistant</Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex h-[100dvh] w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-5 py-4 text-left">
          <SheetTitle>Help assistant</SheetTitle>
          <SheetDescription>Ask how to do something in TilawaNow. Uses your Puter account, like Ask AI.</SheetDescription>
        </SheetHeader>
        <div ref={listRef} className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {messages.length === 0 && (
            <div className="space-y-2">
              {["How do I listen offline?", "How do I change the reciter?", "How do I move my progress to a new phone?"].map((s) => (
                <button key={s} type="button" onClick={() => setInput(s)} className="block w-full rounded-2xl border border-border px-4 py-2.5 text-left text-sm hover:bg-muted">{s}</button>
              ))}
            </div>
          )}
          {messages.map((m, i) => m.role === "user" ? (
            <div key={i} className="flex justify-end"><p className="max-w-[85%] rounded-2xl rounded-br-md bg-muted px-4 py-2 text-sm">{m.content}</p></div>
          ) : (
            <MessageWithOffers key={i} content={m.content} onNavigate={go} />
          ))}
          {loading && <p role="status" className="ai-shimmer text-sm font-medium">Thinking</p>}
        </div>
        <form className="flex items-center gap-2 border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <label htmlFor="help-input" className="sr-only">Ask the help assistant</label>
          <Input id="help-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="How do I…" className="h-11 rounded-full" />
          <Button type="submit" size="icon" className="h-11 w-11 shrink-0 rounded-full" disabled={!input.trim() || loading} aria-label="Send"><ArrowUp className="h-5 w-5" /></Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/* ───────────── Page ───────────── */

export default function HelpPage() {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (f: Faq) => words.every((w) => `${f.q} ${f.text}`.toLowerCase().includes(w));
  const topics = words.length ? TOPICS.map((t) => ({ ...t, faqs: t.faqs.filter(matches) })).filter((t) => t.faqs.length) : TOPICS;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-6 md:px-8 md:pb-20 md:pt-10">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Help</h1>
        <p className="mt-2 text-muted-foreground">Answers to common questions about listening, reading and your data.</p>
        <div className="relative mt-6">
          <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <label htmlFor="help-search" className="sr-only">Search help</label>
          <Input id="help-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search help"
            className="h-12 rounded-full pl-11 text-base" />
        </div>
        {!words.length && (
          <nav aria-label="Topics" className="mt-4 flex flex-wrap gap-2">
            {TOPICS.map((t) => (
              <a key={t.id} href={`#${t.id}`} className="rounded-full bg-muted px-3.5 py-1.5 text-sm text-foreground/85 hover:bg-muted/70">{t.title}</a>
            ))}
          </nav>
        )}
      </header>

      <div className="mt-10 space-y-10">
        {topics.map((topic) => (
          <section key={topic.id} id={topic.id} aria-labelledby={`${topic.id}-title`} className="scroll-mt-20">
            <h2 id={`${topic.id}-title`} className="text-lg font-semibold text-foreground">{topic.title}</h2>
            <Accordion type="multiple" defaultValue={words.length ? topic.faqs.map((f) => f.q) : []} className="mt-2">
              {topic.faqs.map((f) => (
                <AccordionItem key={f.q} value={f.q} className="border-border">
                  <AccordionTrigger className="text-left text-[15px] font-medium hover:no-underline">{f.q}</AccordionTrigger>
                  <AccordionContent className="text-[15px] leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        ))}
        {words.length > 0 && topics.length === 0 && (
          <p className="rounded-2xl border border-border px-5 py-4 text-muted-foreground">
            Nothing matches &ldquo;{query}&rdquo;. Try other words, ask the help assistant, or contact us below.
          </p>
        )}
      </div>

      <section aria-labelledby="still-stuck" className="mt-14 rounded-2xl border border-border bg-card p-6">
        <h2 id="still-stuck" className="text-lg font-semibold text-foreground">Still stuck?</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">Ask the help assistant, or write to us by email or WhatsApp.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <HelpAssistant />
          <Button asChild variant="secondary" className="gap-2 rounded-full"><Link href="/contact"><Mail className="h-4 w-4" /> Contact</Link></Button>
        </div>
      </section>
    </div>
  );
}
