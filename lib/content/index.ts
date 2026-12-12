import en from "./en";

/**
 * All copy lives in ./en and ./pt. Each page passes one language to
 * <ContentProvider>, so the browser only downloads the one it shows.
 */
export type Content = typeof en;
export type Lang = "en" | "pt";

export const PATHS: Record<Lang, string> = { en: "/", pt: "/pt" };
export const LOCALES: Record<Lang, string> = { en: "en-GB", pt: "pt-BR" };

/** Fills `{name}` placeholders: fmt("{n} min ago", { n: 3 }). */
export const fmt = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));

/** The same in every language. */
export const links = [
  { id: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/carlos-eduardo-martins-filho-8a38b3174/" },
  { id: "github", label: "GitHub", href: "https://github.com/Arduke" },
  { id: "whatsapp", label: "WhatsApp", href: "https://wa.me/5513991368374" },
];

/** Lighthouse scores of the last local audit, shown when the live API is unavailable. */
export const baseline = {
  date: "2026-12-02",
  mobile: { performance: 97, accessibility: 100, "best-practices": 100, seo: 100 },
  desktop: { performance: 100, accessibility: 100, "best-practices": 100, seo: 100 },
};
