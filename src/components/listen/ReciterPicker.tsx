"use client";

import { Check, ChevronDown, Mic2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePreferredReciter } from "@/lib/listen";
import { AVAILABLE_RECITERS, getReciterShortName, setPreferredReciterId } from "@/lib/quran-api";
import { cn } from "@/lib/utils";

/** Chooses the reciter used everywhere: cards, the player, downloads. */
export function ReciterPicker({ className }: { className?: string }) {
  const reciterId = usePreferredReciter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "inline-flex h-9 max-w-full items-center gap-2 rounded-full bg-foreground px-4 text-sm font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          className,
        )}
        aria-label={`Reciter: ${getReciterShortName(reciterId)}. Change reciter`}
      >
        <Mic2 className="h-4 w-4 shrink-0" />
        <span className="truncate">{getReciterShortName(reciterId)}</span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel className="font-normal text-muted-foreground">Listen with</DropdownMenuLabel>
        {AVAILABLE_RECITERS.map((reciter) => (
          <DropdownMenuItem key={reciter.id} onSelect={() => setPreferredReciterId(reciter.id)} className="gap-3">
            <Check className={cn("h-4 w-4", reciter.id === reciterId ? "opacity-100" : "opacity-0")} />
            <span className="flex-1">{reciter.name.replace(" (Default)", "")}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
