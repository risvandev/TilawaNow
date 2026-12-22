/**
 * TilawaNow - A modern Quran platform.
 * Copyright (c) 2026 Muhammed Risvan.
 * Licensed under the GNU Affero General Public License v3.0.
 */

import type { Metadata } from "next";
import Script from "next/script";
import { Amiri, Aref_Ruqaa, Inter } from "next/font/google";
import "@/index.css";
import { Providers } from "@/components/Providers";
import { ClientLayout } from "@/components/layout/ClientLayout";
import { Analytics } from "@vercel/analytics/react";


const inter = Inter({ subsets: ["latin"] });
// Arabic text and surah covers. Self-hosted by Next, so no request to Google.
const amiri = Amiri({ weight: ["400", "700"], subsets: ["arabic", "latin"], variable: "--font-amiri", display: "swap" });
const arefRuqaa = Aref_Ruqaa({ weight: ["400", "700"], subsets: ["arabic"], variable: "--font-ruqaa", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://tilawanow.vercel.app"),
  title: "TilawaNow",
  description: "Read, listen, and reflect on the Holy Quran through a modern and respectful digital experience.",
  icons: {
    icon: "/icon for app.png",
    apple: "/icon for app.png",
  },
  openGraph: {
    title: "TilawaNow",
    description: "A modern Quran platform to read, listen, and understand the Quran with clarity and ease.",
    url: "https://tilawanow.vercel.app",
    siteName: "TilawaNow",
    images: ["/hero_section.webp"],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TilawaNow",
    description: "Read, listen, and reflect on the Holy Quran through a modern and respectful digital experience.",
    images: ["/hero_section.webp"],
  },
  verification: {
    google: "ocIOVZe3l3sNdnDfLVN2NRpcLTvCQXF1MY37V4slakk",
  },
  manifest: "/manifest.webmanifest",
};

export const viewport = {
  themeColor: "#000000",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${amiri.variable} ${arefRuqaa.variable}`} suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://verses.quran.com" />
        <link rel="preconnect" href="https://api.quran.com" />
        <link rel="dns-prefetch" href="https://verses.quran.com" />
        <link rel="dns-prefetch" href="https://api.quran.com" />
        {/* Swap a translation Quran.com withdrew for its replacement, and open or
            close the side panel before the first paint, so it doesn't jump. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("quranTranslation"),r={"131":"20","13":"79","111":"122"};if(t&&r[t])localStorage.setItem("quranTranslation",r[t])}catch(e){}try{var s=localStorage.getItem("tilawa_sidebar_expanded");document.documentElement.dataset.sidebar=(s===null?matchMedia("(min-width: 1280px)").matches:s==="true")?"expanded":"rail"}catch(e){}`,
          }}
        />
      </head>
      <body className={inter.className} suppressHydrationWarning>
        <Providers>
          <ClientLayout>{children}</ClientLayout>
        </Providers>
        <Analytics />

        <Script
          id="schema-org-branding"
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              "name": "TilawaNow",
              "url": "https://tilawanow.vercel.app",
            }),
          }}
        />
      </body>
    </html>
  );
}
