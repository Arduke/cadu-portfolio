"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Content } from "@/lib/content";

const Ctx = createContext<Content | null>(null);

export function ContentProvider({ content, children }: { content: Content; children: ReactNode }) {
  return <Ctx value={content}>{children}</Ctx>;
}

/** The copy of the page's language. */
export function useContent(): Content {
  const c = useContext(Ctx);
  if (!c) throw new Error("useContent needs a <ContentProvider>");
  return c;
}
