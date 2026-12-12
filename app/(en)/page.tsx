import { ContentProvider } from "@/components/Content";
import Experience from "@/components/Experience";
import content from "@/lib/content/en";

export default function Page() {
  return (
    <ContentProvider content={content}>
      <Experience />
    </ContentProvider>
  );
}
