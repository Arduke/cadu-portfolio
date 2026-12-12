"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { AD_LAB_EVENT } from "@/lib/ad-lab";

const AdLab = dynamic(() => import("./AdLab"), { ssr: false });

/** Loads the ad lab the first time someone opens it. */
export default function AdLabGate() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(AD_LAB_EVENT, onOpen);
    return () => window.removeEventListener(AD_LAB_EVENT, onOpen);
  }, []);
  return open ? <AdLab onClose={close} /> : null;
}
