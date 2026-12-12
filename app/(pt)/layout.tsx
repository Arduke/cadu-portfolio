import RootShell, { pageMetadata, pageViewport } from "@/components/RootShell";
import content from "@/lib/content/pt";

export const metadata = pageMetadata(content);
export const viewport = pageViewport;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RootShell lang="pt-BR">{children}</RootShell>;
}
