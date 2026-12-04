import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import SmoothScroll from "@/components/SmoothScroll";
import { hero } from "@/lib/content";
import { siteUrl } from "@/lib/site";
import "./globals.css";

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

const title = `${hero.name} (${hero.nickname}) — Frontend Engineer & Web Performance`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description: hero.subtitle,
  alternates: { canonical: "/" },
  authors: [{ name: hero.name }],
  openGraph: {
    type: "website",
    url: "/",
    siteName: `${hero.name} (${hero.nickname})`,
    title,
    description: hero.subtitle,
    locale: "en_US",
  },
  twitter: { card: "summary_large_image", title, description: hero.subtitle },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#07040d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${grotesk.variable} ${jetbrains.variable}`}>
      <body>
        <div aria-hidden="true" className="grid-floor">
          <div />
        </div>
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
