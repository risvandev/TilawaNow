"use client";

import { usePathname } from "next/navigation";
import { MainLayout } from "@/components/layout/AppSidebar";
import { LegacyImportPrompt } from "@/components/LegacyImportPrompt";

const pagesWithoutSidebar = ["/privacy", "/terms", "/donate", "/funding-policy"];

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Pages that read better full width.
  const showSidebar = !pagesWithoutSidebar.includes(pathname)
    && !pathname?.startsWith("/info/")
    && !pathname?.startsWith("/explained/");

  return (
    <MainLayout showSidebar={showSidebar}>
      {children}
      <LegacyImportPrompt />
    </MainLayout>
  );
}
