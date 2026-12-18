"use client";

import { Check } from "lucide-react";
import { toast } from "sonner";
import { getReciterShortName } from "@/lib/quran-api";
import { toggleFollow } from "@/lib/user-data/model";
import { updateUserData, useUserData } from "@/lib/user-data/store";
import { cn } from "@/lib/utils";

export function FollowButton({ reciterId, className, quiet = false }: { reciterId: number; className?: string; quiet?: boolean }) {
  const { following } = useUserData();
  const followed = following.includes(reciterId);
  const name = getReciterShortName(reciterId);

  return (
    <button
      type="button"
      aria-pressed={followed}
      onClick={() => {
        updateUserData((data) => toggleFollow(data, reciterId));
        toast.success(followed ? `Unfollowed ${name}` : `Following ${name}`);
      }}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        followed || quiet ? "bg-muted text-foreground hover:bg-muted/70" : "bg-foreground text-background hover:bg-foreground/90",
        className,
      )}
    >
      {followed && <Check className="h-4 w-4" />}
      {followed ? "Following" : "Follow"}
    </button>
  );
}
