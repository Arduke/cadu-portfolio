"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const Tour = dynamic(() => import("./Tour"), { ssr: false });

/** No stop is shorter than 14 s, so the tour can load well after the page. */
const LOAD_AFTER_MS = 4000;

export default function TourGate() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // Reduced motion means no movement the visitor didn't ask for.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setOn(true), LOAD_AFTER_MS);
    return () => window.clearTimeout(id);
  }, []);
  return on ? <Tour /> : null;
}
