import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import SmoothScroll from "@/components/SmoothScroll";
import { type Content, PATHS } from "@/lib/content";
import { SECTIONS } from "@/lib/nav";
import { siteUrl } from "@/lib/site";
import "@/app/globals.css";

/**
 * The document around a page. Each language has its own root layout
 * (app/(en), app/(pt)) so <html lang> is right in the static HTML; both render this.
 */

const grotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
  display: "swap",
});

export function pageMetadata({ lang, hero }: Content): Metadata {
  const title = `${hero.name} (${hero.nickname}) — ${hero.metaTitle}`;
  const path = PATHS[lang as keyof typeof PATHS];
  return {
    metadataBase: new URL(siteUrl),
    title,
    description: hero.subtitle,
    alternates: { canonical: path, languages: { en: PATHS.en, "pt-BR": PATHS.pt, "x-default": PATHS.en } },
    authors: [{ name: hero.name }],
    openGraph: {
      type: "website",
      url: path,
      siteName: `${hero.name} (${hero.nickname})`,
      title,
      description: hero.subtitle,
      locale: lang === "pt" ? "pt_BR" : "en_US",
    },
    twitter: { card: "summary_large_image", title, description: hero.subtitle },
    robots: { index: true, follow: true },
  };
}

export const pageViewport: Viewport = {
  themeColor: "#07040d",
  colorScheme: "dark",
};

/**
 * Opened at a #section: the page can only land there once the pins exist, so
 * <main> stays hidden (globals.css) until <Experience> has moved it. Otherwise
 * the section is painted first and then jumps, a full-screen layout shift.
 * Runs before the first paint; the timeout shows the page if its scripts never run.
 */
const HOLD_FOR_JUMP = `if(${JSON.stringify(SECTIONS.filter((s) => s !== "hero"))}.includes(location.hash.slice(1))){var d=document.documentElement;d.dataset.jump="";setTimeout(function(){delete d.dataset.jump},4000)}`;

export default function RootShell({ lang, children }: { lang: string; children: React.ReactNode }) {
  return (
    <html lang={lang} className={`${grotesk.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: HOLD_FOR_JUMP }} />
        <div aria-hidden="true" className="grid-floor">
          <div />
        </div>
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
