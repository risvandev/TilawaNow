import { cn } from "@/lib/utils";
import type { Surah } from "@/lib/quran-api";

/**
 * A surah's "thumbnail": its Arabic name in Ruqaa calligraphy on a field
 * tinted by where it was revealed (Makkah or Madinah).
 */
export function SurahCover({
  surah,
  className,
  size = "md",
  children,
}: {
  surah: Pick<Surah, "name_arabic" | "revelation_place">;
  className?: string;
  size?: "sm" | "md" | "lg";
  children?: React.ReactNode;
}) {
  const meccan = surah.revelation_place?.toLowerCase().startsWith("mak");
  return (
    <div
      className={cn(
        "relative overflow-hidden isolate select-none [container-type:inline-size]",
        meccan
          ? "bg-[hsl(var(--cover-meccan))] text-[hsl(var(--cover-meccan-ink))]"
          : "bg-[hsl(var(--cover-medinan))] text-[hsl(var(--cover-medinan-ink))]",
        className,
      )}
    >
      {/* The same name, much larger and faint, cropped by the edges. */}
      <span
        aria-hidden
        dir="rtl"
        className={cn(
          "absolute -z-10 font-calligraphy leading-none whitespace-nowrap opacity-[0.06] -right-[8%] top-1/2 -translate-y-[58%] text-[58cqi]",
        )}
      >
        {surah.name_arabic}
      </span>
      <span
        aria-hidden
        dir="rtl"
        className={cn(
          "absolute inset-0 flex items-center justify-center font-calligraphy leading-none pb-[3%]",
          size === "sm" ? "text-[19cqi]" : "text-[16cqi]",
        )}
      >
        {surah.name_arabic}
      </span>
      {children}
    </div>
  );
}
