"use client";

import Link from "next/link";
import { FollowButton } from "@/components/listen/FollowButton";
import { ReciterAvatar } from "@/components/listen/ReciterAvatar";
import { usePreferredReciter } from "@/lib/listen";
import { AVAILABLE_RECITERS, reciterDisplayName } from "@/lib/quran-api";
import { useUserData } from "@/lib/user-data/store";

export default function RecitersPage() {
  const { following } = useUserData();
  const preferred = usePreferredReciter();
  const ordered = [
    ...AVAILABLE_RECITERS.filter((r) => following.includes(r.id)),
    ...AVAILABLE_RECITERS.filter((r) => !following.includes(r.id)),
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 md:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Reciters</h1>
      <p className="mt-1 text-sm text-muted-foreground">Each reciter has a channel with the complete Quran. Follow the ones you listen to most.</p>

      <ul className="mt-8 divide-y divide-border">
        {ordered.map((reciter) => (
          <li key={reciter.id} className="flex items-center gap-4 py-4">
            <Link href={`/reciters/${reciter.id}`} className="flex min-w-0 flex-1 items-center gap-4 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ReciterAvatar reciterId={reciter.id} className="h-16 w-16 md:h-20 md:w-20" />
              <span className="min-w-0">
                <span className="block truncate font-semibold text-foreground md:text-lg">{reciterDisplayName(reciter.id)}</span>
                <span className="block text-sm text-muted-foreground">
                  {reciter.style}{reciter.id === preferred ? ", your current reciter" : ""}
                </span>
              </span>
            </Link>
            <FollowButton reciterId={reciter.id} />
          </li>
        ))}
      </ul>
    </div>
  );
}
