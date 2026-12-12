"use client";

import dynamic from "next/dynamic";
import Analytics from "./Analytics";
import AdLabGate from "./adlab/AdLabGate";
import EmailNotice from "./contact/EmailNotice";
import TrackingGate from "./tracking/TrackingGate";
import TerminalGate from "./terminal/TerminalGate";
import TourGate from "./tour/TourGate";

// The reticle only matters once a mouse moves; keep it out of the main chunk.
const Crosshair = dynamic(() => import("./Crosshair"), { ssr: false });

/** Easter eggs and overlays that sit on top of the page, outside the pinned sections. */
export default function Extras() {
  return (
    <>
      <Analytics />
      <TrackingGate />
      <TerminalGate />
      <EmailNotice />
      <AdLabGate />
      <TourGate />
      <Crosshair />
    </>
  );
}
