import { cn } from "@/lib/utils";
import { getReciter } from "@/lib/quran-api";

/** A reciter's "channel picture": the name they're known by, in Ruqaa. */
export function ReciterAvatar({ reciterId, className }: { reciterId: number; className?: string }) {
  const reciter = getReciter(reciterId);
  return (
    <span
      aria-hidden
      className={cn(
        "relative grid aspect-square shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-foreground [container-type:inline-size]",
        className,
      )}
    >
      <span dir="rtl" className="whitespace-nowrap px-[8%] pb-[6%] font-calligraphy text-[22cqi] leading-none">
        {reciter?.arabic ?? "قارئ"}
      </span>
    </span>
  );
}
