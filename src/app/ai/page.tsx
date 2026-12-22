"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import {
  ArrowDown, ArrowRight, ArrowUp, Check, Copy, Loader2, LogOut, MoreHorizontal,
  Quote, RotateCcw, Sparkles, SquarePen, Square, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getAssistantPath } from "@/lib/assistant-navigation";
import { loadPuter, getPuter } from "@/lib/puter-service";
import {
  streamChatWithAI, ChatMessage, generateCompanionSystemPrompt, AIChatMode,
  determineRequiredTools, executeTextToolCall, getToolStatusMessage,
} from "@/lib/ai-service";
import { useAICompanion } from "@/contexts/AICompanionContext";
import { cn } from "@/lib/utils";

const QURAN_EXPERT_PROMPT = `SYSTEM PROMPT — TilawaNow Islamic Assistant

You are a grounded, reliable Quranic companion.
Your primary goal is to help users understand the Quran through verified classical interpretations.

OPERATING MODES:
1. QUICK: Brief, direct answers based on reliable knowledge.
2. RESEARCH: Deeper, more detailed analysis. Always prioritize classical sources.

AVAILABLE TOOLS & CONTEXT:
The system automatically fetches Quranic text, translations, and Tafsir for you before you respond.
If you see a [SYSTEM TOOL EXECUTION] block in your memory, you MUST use that exact data to formulate your answer.
Do NOT guess or hallucinate Quranic translations or Tafsirs. Rely strictly on the provided tool data.

STRICT PROTOCOL:
- Never invent interpretations (hallucinate).
- If grounded context is fetched via tools, summarize and simplify it using the structured output format.
- Maintain academic rigor and respectful tone.
- Do NOT start your response with "Wa Alaikum Assalam" or other greetings unless the user explicitly greeted you in their message.
`;

const HISTORY_KEY = "tilawanow_chat_history";
const OFFER = /\[\[OFFER_NAVIGATE:\s*(.*?)\s*\|\s*(.*?)\s*\]\]/g;
const NAVIGATE = /\[\[NAVIGATE:\s*(.*?)\s*\]\]/;

const MODES: { value: AIChatMode; label: string; hint: string }[] = [
  { value: "Quick", label: "Quick", hint: "Short, fast answers" },
  { value: "Research", label: "Research", hint: "Longer, more detailed answers from a larger model. Slower, and uses more of your Puter allowance." },
];

/* ───────────────────────── Messages ───────────────────────── */

/** Markdown is parsed only when a message's text changes. */
const Markdown = memo(function Markdown({ text }: { text: string }) {
  return <div className="markdown-content"><ReactMarkdown>{text}</ReactMarkdown></div>;
});

function CopyReply({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button variant="ghost" size="sm" className="h-8 gap-1.5 rounded-full px-2.5 text-muted-foreground"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }
        catch { toast.error("Couldn't copy. Select the text and copy it yourself."); }
      }}>
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

const MessageItem = memo(function MessageItem({ message, streaming, canRetry, onRetry, onNavigate }: {
  message: ChatMessage; streaming: boolean; canRetry: boolean;
  onRetry: () => void; onNavigate: (path: string, label: string) => void;
}) {
  const content = message.content || "";
  if (message.role === "user") {
    const quote = content.match(/^> (.*)\n\n([\s\S]*)$/);
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-3xl rounded-br-lg bg-muted px-4 py-2.5 text-[15px] leading-relaxed text-foreground [overflow-wrap:anywhere] md:max-w-[75%]">
          {quote && <p className="mb-1.5 border-l-2 border-foreground/25 pl-2.5 text-sm text-muted-foreground line-clamp-3">{quote[1]}</p>}
          <p className="whitespace-pre-wrap">{quote ? quote[2] : content}</p>
        </div>
      </div>
    );
  }

  const text = content.replace(OFFER, "").trim();
  const offers = Array.from(content.matchAll(OFFER))
    .map((m) => ({ path: getAssistantPath(m[1]), label: m[2] }))
    .filter((o): o is { path: string; label: string } => !!o.path);

  return (
    <div className="ai-response-content group min-w-0 text-[15px] leading-relaxed [overflow-wrap:anywhere] md:text-base">
      <Markdown text={text} />
      {!streaming && offers.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {offers.map((offer) => (
            <Button key={offer.path + offer.label} variant="secondary" size="sm" className="gap-1.5 rounded-full" onClick={() => onNavigate(offer.path, offer.label)}>
              {offer.label}<ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ))}
        </div>
      )}
      {!streaming && text && (
        <div className="-ml-2.5 mt-2 flex gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 md:[.is-last_&]:opacity-100">
          <CopyReply text={text} />
          {canRetry && (
            <Button variant="ghost" size="sm" className="h-8 gap-1.5 rounded-full px-2.5 text-muted-foreground" onClick={onRetry}>
              <RotateCcw className="h-4 w-4" /> Try again
            </Button>
          )}
        </div>
      )}
    </div>
  );
});

/* ───────────────────────── Connect screen ───────────────────────── */

function ConnectScreen({ ready, connecting, failed, onConnect, suggestions }: {
  ready: boolean; connecting: boolean; failed: boolean; onConnect: () => void; suggestions: string[];
}) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-5 py-10">
      <div className="w-full max-w-md">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-muted"><Sparkles className="h-6 w-6" /></span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground md:text-3xl">Ask AI about the Qur&rsquo;an</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
          Ask what a verse means, what a surah is about, or where the Qur&rsquo;an speaks of something. Answers draw on the
          verse text, its translation and Ibn Kathir&rsquo;s tafsir.
        </p>

        <ul className="mt-6 space-y-2 text-sm">
          {suggestions.slice(0, 3).map((s) => (
            <li key={s} className="rounded-2xl border border-border px-4 py-3 text-foreground/80">{s}</li>
          ))}
        </ul>

        <div className="mt-8 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-medium text-foreground">Connect Puter to start</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Ask AI runs on Puter, a free service. Sign in or create a Puter account once in the window that opens. Your
            questions go to Puter, not to TilawaNow.
          </p>
          <Button onClick={onConnect} disabled={!ready || connecting} className="mt-4 h-11 w-full rounded-full text-[15px]">
            {!ready ? <><Loader2 className="h-4 w-4 animate-spin" /> Loading</>
              : connecting ? <><Loader2 className="h-4 w-4 animate-spin" /> Waiting for Puter…</>
              : "Connect with Puter"}
          </Button>
          {failed && (
            <p role="alert" className="mt-3 text-sm text-muted-foreground">
              The Puter window closed before you signed in. Try again; if no window opens, allow pop-ups for this site.
            </p>
          )}
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          How Puter handles your questions is covered in the <Link href="/privacy" className="underline underline-offset-2">privacy policy</Link>.
        </p>
      </div>
    </div>
  );
}

/* ───────────────────────── Page ───────────────────────── */

export default function AIPage() {
  const router = useRouter();
  const { currentContext, userAIMemory } = useAICompanion();

  const [mounted, setMounted] = useState(false);
  const [puterReady, setPuterReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connectFailed, setConnectFailed] = useState(false);

  const [chatMode, setChatMode] = useState<AIChatMode>("Quick");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [toolStatus, setToolStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quotedText, setQuotedText] = useState<string | null>(null);
  const [selectionPopup, setSelectionPopup] = useState<{ text: string; x: number; y: number } | null>(null);
  const [showJump, setShowJump] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const keepLatestVisible = useRef(true);
  const lastPinnedTop = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const verseKey = currentContext.verseKey;
  const suggestions = [
    ...(verseKey ? [`Explain verse ${verseKey}, the one I was reading`] : []),
    "What is Ayat al-Kursi (2:255) about?",
    "What are the main themes of Surah Al-Kahf?",
    "Which verses talk about patience?",
    "What does Ibn Kathir say about 1:5?",
  ].slice(0, 4);

  // Restore this tab's conversation and connect to Puter.
  useEffect(() => {
    setMounted(true);
    try {
      const saved = JSON.parse(sessionStorage.getItem(HISTORY_KEY) ?? "null");
      if (Array.isArray(saved)) {
        setMessages(saved
          .filter((m) => m && (m.role === "user" || m.role === "assistant"))
          .map((m) => ({ role: m.role, content: typeof m.content === "string" ? m.content : "" })));
      }
    } catch { /* ignore a damaged saved chat */ }
    let live = true;
    loadPuter().then((puter) => {
      if (!live || !puter) return;
      setPuterReady(true);
      setSignedIn(!!puter.auth.isSignedIn());
    }).catch(() => { if (live) setPuterReady(true); });
    return () => { live = false; };
  }, []);

  // Save the conversation when a reply finishes, not on every streamed word.
  useEffect(() => {
    if (!mounted || isLoading) return;
    const finished = messages.filter((m) => m.content);
    if (finished.length) sessionStorage.setItem(HISTORY_KEY, JSON.stringify(finished));
    else sessionStorage.removeItem(HISTORY_KEY);
  }, [messages, mounted, isLoading]);

  // Keep the newest text in view while it arrives, unless the reader scrolled up.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const pin = () => {
      if (!keepLatestVisible.current) return;
      list.scrollTop = list.scrollHeight;
      lastPinnedTop.current = list.scrollTop;
    };
    const observer = new ResizeObserver(pin);
    observer.observe(list);
    if (list.firstElementChild) observer.observe(list.firstElementChild);
    pin();
    return () => observer.disconnect();
  }, [mounted, signedIn, messages.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const onListScroll = () => {
    const list = listRef.current;
    if (!list) return;
    const fromBottom = list.scrollHeight - list.scrollTop - list.clientHeight;
    setShowJump(fromBottom >= 120);
    if (fromBottom < 80) keepLatestVisible.current = true;
    else if (list.scrollTop < lastPinnedTop.current - 1) keepLatestVisible.current = false;
    if (selectionPopup) setSelectionPopup(null);
  };

  // Select text in a reply to ask a follow-up about it.
  useEffect(() => {
    if (!mounted) return;
    const onMouseUp = () => setTimeout(() => {
      const selection = window.getSelection();
      const text = selection?.toString().trim() ?? "";
      if (!selection || selection.isCollapsed || text.length < 3) return setSelectionPopup(null);
      const range = selection.getRangeAt(0);
      const node = range.commonAncestorContainer;
      const element = node.nodeType === 3 ? node.parentElement : (node as HTMLElement);
      if (!element?.closest(".ai-response-content")) return setSelectionPopup(null);
      const rect = range.getBoundingClientRect();
      setSelectionPopup({ text, x: rect.left + rect.width / 2, y: rect.top });
    }, 30);
    document.addEventListener("mouseup", onMouseUp);
    return () => document.removeEventListener("mouseup", onMouseUp);
  }, [mounted]);

  const connect = async () => {
    const puter = getPuter() ?? await loadPuter().catch(() => null);
    if (!puter) return;
    setConnecting(true);
    setConnectFailed(false);
    try {
      await puter.auth.signIn();
      setSignedIn(true);
      toast.success("Connected to Puter");
      requestAnimationFrame(() => textareaRef.current?.focus());
    } catch {
      setConnectFailed(true);
    } finally {
      setConnecting(false);
    }
  };

  const disconnect = () => {
    getPuter()?.auth.signOut();
    setSignedIn(false);
    toast("Disconnected from Puter");
  };

  const navigateTo = useCallback((path: string, label: string) => {
    const target = getAssistantPath(path);
    if (!target) return;
    toast(`Opening ${label}`);
    router.push(target);
  }, [router]);

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages((prev) => (prev.at(-1)?.role === "assistant" && !prev.at(-1)?.content ? prev.slice(0, -1) : prev));
    setIsLoading(false);
    setToolStatus(null);
  };

  const send = async (text: string, base: ChatMessage[] = messages, quote: string | null = quotedText) => {
    const question = text.trim();
    if (!question || isLoading) return;
    const finalMessage = quote ? `> ${quote}\n\n${question}` : question;
    const history: ChatMessage[] = [...base, { role: "user", content: finalMessage }];

    setInput("");
    setQuotedText(null);
    setError(null);
    setShowJump(false);
    setToolStatus(null);
    setMessages([...history, { role: "assistant", content: "" }]);
    setIsLoading(true);
    keepLatestVisible.current = true;

    const controller = new AbortController();
    abortRef.current = controller;
    const mode = chatMode;

    try {
      const systemPrompt = generateCompanionSystemPrompt({
        ...userAIMemory,
        currentPosition: currentContext.verseKey ? {
          surahId: currentContext.surahId!, ayahNumber: currentContext.ayahNumber!, verseKey: currentContext.verseKey,
        } : undefined,
      }, QURAN_EXPERT_PROMPT);
      const chat: ChatMessage[] = [{ role: "system", content: systemPrompt }, ...history.slice(-5)];
      const options = { mode, verseKey: currentContext.verseKey || undefined };

      // Fetch the verses, translation or tafsir the question needs first.
      const tools = await determineRequiredTools(chat, options);
      if (controller.signal.aborted) return;
      let fetched = "";
      for (const tool of tools ?? []) {
        if (controller.signal.aborted) return;
        if (!tool.tool || !tool.verseKey) continue;
        setToolStatus(getToolStatusMessage(tool.tool));
        fetched += `[SYSTEM TOOL EXECUTION: ${tool.tool} for ${tool.verseKey}]\nRESULT:\n${await executeTextToolCall(tool.tool, tool.verseKey)}\n\n`;
      }
      if (fetched) chat.push({ role: "system", content: `Use the following fetched data to answer the user:\n\n${fetched}` });
      if (controller.signal.aborted) return;
      setToolStatus(null);

      // Stream the reply, drawing at most once per frame.
      let full = "";
      let frame = 0;
      const flush = () => {
        frame = 0;
        const shown = full.replace(/\[\[NAVIGATE:.*?\]\]/g, "").trim();
        setMessages((prev) => {
          const last = prev.at(-1);
          if (!last || last.role !== "assistant" || last.content === shown) return prev;
          return [...prev.slice(0, -1), { ...last, content: shown }];
        });
      };
      await streamChatWithAI(chat, (chunk) => {
        full += chunk;
        frame ||= requestAnimationFrame(flush);
      }, options, controller.signal);
      if (frame) cancelAnimationFrame(frame);
      if (controller.signal.aborted) return;
      flush();

      const target = full.match(NAVIGATE)?.[1];
      const path = target ? getAssistantPath(target) : null;
      if (path) {
        toast(`Opening ${path}`);
        setTimeout(() => router.push(path), 900);
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      const message = err instanceof Error ? err.message : typeof err === "string" ? err : "";
      setMessages((prev) => (prev.at(-1)?.role === "assistant" && !prev.at(-1)?.content ? prev.slice(0, -1) : prev));
      const status = (err as { status?: number } | null)?.status;
      if (status === 401 || /unauthori[sz]ed|token|session/i.test(message)) {
        getPuter()?.auth.signOut();
        setSignedIn(false);
        toast("Your Puter session ended. Connect again to keep asking.");
      } else {
        setError(/network|fetch|offline/i.test(message)
          ? "Couldn't reach Puter. Check your connection and try again."
          : "Puter didn't send a reply. Try again in a moment.");
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsLoading(false);
        setToolStatus(null);
      }
    }
  };

  /** Ask the last question again, replacing its answer. */
  const retry = useCallback(() => {
    const index = messages.map((m) => m.role).lastIndexOf("user");
    if (index < 0) return;
    void send(messages[index].content, messages.slice(0, index), null);
  }, [messages]); // eslint-disable-line react-hooks/exhaustive-deps

  const newChat = () => {
    if (isLoading) stop();
    const previous = messages;
    setMessages([]);
    setError(null);
    sessionStorage.removeItem(HISTORY_KEY);
    if (previous.length) toast("Started a new chat", { action: { label: "Undo", onClick: () => setMessages(previous) } });
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  if (!mounted) return null;

  const hasConversation = messages.length > 0;
  const lastAssistant = messages.map((m) => m.role).lastIndexOf("assistant");

  return (
    <div className="relative flex min-h-0 w-full flex-1 flex-col bg-background">
      {!signedIn ? (
        <ConnectScreen ready={puterReady} connecting={connecting} failed={connectFailed} onConnect={connect} suggestions={suggestions} />
      ) : (
        <>
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4 md:px-6">
            <h1 className="flex items-center gap-2 font-semibold text-foreground"><Sparkles className="h-4 w-4" /> Ask AI</h1>
            <div className="flex items-center gap-1">
              {hasConversation && (
                <Button variant="ghost" size="sm" className="gap-2 rounded-full" onClick={newChat} aria-label="New chat">
                  <SquarePen className="h-4 w-4" /><span className="hidden sm:inline">New chat</span>
                </Button>
              )}
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-full" aria-label="More options"><MoreHorizontal className="h-5 w-5" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal text-muted-foreground">Connected to Puter</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="gap-3" onSelect={disconnect}><LogOut className="h-4 w-4" /> Disconnect</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <div className="relative flex min-h-0 flex-1 flex-col">
            {hasConversation ? (
              <div ref={listRef} role="log" aria-label="Conversation" aria-live="polite" aria-busy={isLoading}
                onScroll={onListScroll} className="ai-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain" style={{ overflowAnchor: "none" }}>
                <div className="mx-auto max-w-3xl space-y-8 px-4 pb-6 pt-6 md:px-6 md:pt-8">
                  {messages.map((message, index) => {
                    const isLast = index === messages.length - 1;
                    if (message.role === "assistant" && !message.content && isLoading && isLast) {
                      return (
                        <p key={index} role="status" className="ai-shimmer text-sm font-medium">
                          {(toolStatus ?? "Thinking").replace(/\.+$/, "")}
                        </p>
                      );
                    }
                    if (message.role === "assistant" && !message.content) return null;
                    return (
                      <div key={index} className={cn(index === lastAssistant && "is-last")}>
                        <MessageItem message={message} streaming={isLoading && isLast}
                          canRetry={index === lastAssistant && !isLoading}
                          onRetry={retry} onNavigate={navigateTo} />
                      </div>
                    );
                  })}
                  {error && (
                    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm">
                      <span className="text-foreground">{error}</span>
                      <Button size="sm" variant="secondary" className="gap-1.5 rounded-full" onClick={retry}><RotateCcw className="h-4 w-4" /> Try again</Button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-8">
                <div className="w-full max-w-2xl">
                  <h2 className="text-center text-2xl font-semibold tracking-tight text-foreground md:text-3xl">What would you like to understand?</h2>
                  <p className="mt-2 text-center text-sm text-muted-foreground">Ask about a verse, a surah, or a theme in the Qur&rsquo;an.</p>
                  <div className="mt-8 grid gap-2 sm:grid-cols-2">
                    {suggestions.map((s) => (
                      <button key={s} type="button" onClick={() => send(s)}
                        className="rounded-2xl border border-border px-4 py-3 text-left text-sm text-foreground/85 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {hasConversation && showJump && (
              <Button size="sm" variant="secondary" className="absolute bottom-3 left-1/2 -translate-x-1/2 gap-1.5 rounded-full border border-border shadow-md"
                onClick={() => {
                  const list = listRef.current;
                  if (!list) return;
                  keepLatestVisible.current = true;
                  list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
                  setShowJump(false);
                }}>
                <ArrowDown className="h-4 w-4" /> Latest
              </Button>
            )}
          </div>

          <div className="shrink-0 px-3 pb-3 pt-2 md:px-6 md:pb-5">
            <form className="mx-auto max-w-3xl" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
              <div className="rounded-[1.75rem] border border-border bg-card p-2 shadow-sm transition-colors focus-within:border-foreground/30">
                {quotedText && (
                  <div className="mx-1 mb-1 mt-1 flex items-start gap-2 rounded-2xl bg-muted px-3 py-2">
                    <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <p className="line-clamp-2 flex-1 text-sm text-muted-foreground">{quotedText}</p>
                    <button type="button" aria-label="Remove quote" onClick={() => setQuotedText(null)} className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
                  </div>
                )}
                {/* The hidden copy grows with the text, so the box resizes without measuring. */}
                <div className="grid px-2">
                  <div aria-hidden className="invisible col-start-1 row-start-1 max-h-[min(200px,30dvh)] min-h-[44px] whitespace-pre-wrap break-words py-2.5 text-base leading-relaxed">{input + " "}</div>
                  <textarea ref={textareaRef} rows={1} value={input} aria-label="Ask a question"
                    placeholder={verseKey ? `Ask about ${verseKey}, or anything else` : "Ask about the Qur’an"}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(input); }
                    }}
                    className="col-start-1 row-start-1 max-h-[min(200px,30dvh)] min-h-[44px] w-full resize-none overflow-y-auto bg-transparent py-2.5 text-base leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none" />
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <div role="radiogroup" aria-label="Answer style" className="inline-flex rounded-full bg-muted p-0.5">
                    {MODES.map((m) => (
                      <button key={m.value} type="button" role="radio" aria-checked={chatMode === m.value} title={m.hint}
                        onClick={() => setChatMode(m.value)}
                        className={cn("rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          chatMode === m.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {isLoading ? (
                    <Button type="button" size="icon" className="h-9 w-9 rounded-full" aria-label="Stop" onClick={stop}><Square className="h-3.5 w-3.5 fill-current" /></Button>
                  ) : (
                    <Button type="submit" size="icon" className="h-9 w-9 rounded-full" aria-label="Send" disabled={!input.trim()}><ArrowUp className="h-5 w-5" /></Button>
                  )}
                </div>
              </div>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                {chatMode === "Research" ? "Research gives longer answers and uses more of your Puter allowance. " : ""}
                AI can be wrong. Check anything important with a scholar.
              </p>
            </form>
          </div>
        </>
      )}

      {selectionPopup && (
        <button type="button" style={{ left: selectionPopup.x, top: selectionPopup.y - 44 }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => { setQuotedText(selectionPopup.text); setSelectionPopup(null); window.getSelection()?.removeAllRanges(); textareaRef.current?.focus(); }}
          className="fixed z-50 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-foreground px-3.5 py-2 text-xs font-medium text-background shadow-lg">
          <Quote className="h-3.5 w-3.5" /> Ask about this
        </button>
      )}
    </div>
  );
}
