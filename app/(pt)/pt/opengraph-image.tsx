import { socialAlt, socialCard } from "@/components/SocialCard";
import content from "@/lib/content/pt";

export const alt = socialAlt(content);
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return socialCard(content);
}
