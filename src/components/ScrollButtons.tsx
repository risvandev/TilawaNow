import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface ScrollButtonsProps {
  onScrollToTop?: () => void;
  onScrollToBottom?: () => void;
  className?: string;
}

/**
 * After a fast swipe, offers a jump to the top or the bottom in the same
 * direction. Checks scrolling once per frame and touches no layout.
 */
export const ScrollButtons = ({ onScrollToTop, onScrollToBottom, className }: ScrollButtonsProps) => {
  const [shown, setShown] = useState<"top" | "bottom" | null>(null);
  const shownRef = useRef<"top" | "bottom" | null>(null);

  useEffect(() => {
    let lastY = window.scrollY;
    let run = 0;
    let runStart = 0;
    let frame = 0;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const show = (value: "top" | "bottom" | null) => {
      if (shownRef.current === value) return;
      shownRef.current = value;
      setShown(value);
    };

    const check = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - lastY;
      lastY = y;
      // Ignore jumps made by code, such as following the recitation.
      if (Math.abs(delta) > 400) { run = 0; return; }
      if (!delta) return;
      const now = performance.now();
      if (Math.sign(delta) !== Math.sign(run) || now - runStart > 400) { run = 0; runStart = now; }
      run += delta;
      if (Math.abs(run) > 600) {
        const nearBottom = y + window.innerHeight > document.documentElement.scrollHeight - 600;
        show(run > 0 ? (nearBottom ? null : "bottom") : (y > 600 ? "top" : null));
        run = 0;
        runStart = now;
      }
      clearTimeout(hide);
      hide = setTimeout(() => show(null), 2500);
    };

    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      clearTimeout(hide);
    };
  }, []);

  const jump = () => {
    if (shown === "top") (onScrollToTop ?? (() => window.scrollTo({ top: 0 })))();
    else (onScrollToBottom ?? (() => window.scrollTo({ top: document.documentElement.scrollHeight })))();
    shownRef.current = null;
    setShown(null);
  };

  return (
    <div
      className={cn(
        "fixed left-1/2 z-[105] -translate-x-1/2 transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none",
        className || "bottom-10",
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
      )}
    >
      <button
        type="button"
        onClick={jump}
        tabIndex={shown ? 0 : -1}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-medium text-foreground shadow-lg outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        {shown === "top" ? <><ArrowUp className="h-4 w-4" />Back to top</> : <><ArrowDown className="h-4 w-4" />To the end</>}
      </button>
    </div>
  );
};
