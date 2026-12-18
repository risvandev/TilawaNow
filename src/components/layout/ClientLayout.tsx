"use client";

import { usePathname } from "next/navigation";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { MainLayout } from "@/components/layout/AppSidebar";
import FocusMode from "@/components/player/FocusMode";
import { LegacyImportPrompt } from "@/components/LegacyImportPrompt";

const pagesWithoutSidebar = ["/privacy", "/terms", "/donate", "/funding-policy"];

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Pages that read better full width.
  const showSidebar = !pagesWithoutSidebar.includes(pathname)
    && !pathname?.startsWith("/info/")
    && !pathname?.startsWith("/explained/");

  const { isFullPlayerOpen, isFocusMode } = useAudioPlayer();
  const showSidebarFinal = showSidebar && !isFocusMode;

  return (
    <MainLayout showSidebar={showSidebarFinal}>
      <div className={(isFullPlayerOpen || isFocusMode) ? "hidden" : "contents"}>
        {children}
      </div>
      <FocusMode />
      <LegacyImportPrompt />
    </MainLayout>
  );
}
