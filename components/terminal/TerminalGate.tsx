"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { TERMINAL_OPEN_EVENT } from "@/lib/terminal";

const Terminal = dynamic(() => import("./Terminal"), { ssr: false });

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** Opens the hidden terminal on ~ (or `), including the ~ dead key on ABNT2 keyboards. */
export default function TerminalGate() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const tilde = e.key === "~" || e.key === "`" || (e.key === "Dead" && (e.code === "Quote" || e.code === "Backquote"));
      if (!tilde) return;
      e.preventDefault();
      setOpen(true);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(TERMINAL_OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(TERMINAL_OPEN_EVENT, onOpen);
    };
  }, []);

  return open ? <Terminal onClose={close} /> : null;
}
