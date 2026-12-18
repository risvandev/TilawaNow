"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** A titled, horizontally scrolling row of cards. */
export function Shelf({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: { label: string; href: string };
  children: React.ReactNode;
  className?: string;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const scroll = (direction: 1 | -1) => {
    const row = rowRef.current;
    if (row) row.scrollBy({ left: direction * row.clientWidth * 0.9, behavior: "smooth" });
  };

  return (
    <section className={cn("min-w-0", className)} aria-label={title}>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-xl font-bold tracking-tight text-foreground">{title}</h2>
        {action && (
          <Link href={action.href} className="ml-2 rounded-full px-3 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
            {action.label}
          </Link>
        )}
        <div className="ml-auto hidden gap-1 md:flex">
          <button type="button" onClick={() => scroll(-1)} aria-label={`Scroll ${title} back`} className="grid h-9 w-9 place-items-center rounded-full border border-border text-muted-foreground hover:bg-muted hover:text-foreground">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => scroll(1)} aria-label={`Scroll ${title} forward`} className="grid h-9 w-9 place-items-center rounded-full border border-border text-muted-foreground hover:bg-muted hover:text-foreground">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div
        ref={rowRef}
        className={cn(
          "-mx-4 grid snap-x snap-mandatory grid-flow-col gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 scrollbar-hide md:-mx-0 md:scroll-px-0 md:px-0",
          "auto-cols-[72%] sm:auto-cols-[44%] lg:auto-cols-[calc((100%-3rem)/4)] 2xl:auto-cols-[calc((100%-4rem)/5)]",
          "[&>*]:snap-start",
        )}
      >
        {children}
      </div>
    </section>
  );
}

/** A responsive grid of cards, the same sizes as a shelf. */
export function CardGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid grid-cols-1 gap-x-4 gap-y-8 min-[480px]:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5", className)}>
      {children}
    </div>
  );
}
