import type { MetadataRoute } from "next";
import { PATHS } from "@/lib/content";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = { en: `${siteUrl}${PATHS.en}`, "pt-BR": `${siteUrl}${PATHS.pt}` };
  return Object.values(languages).map((url) => ({
    url,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 1,
    alternates: { languages },
  }));
}
