import { ImageResponse } from "next/og";
import { hero } from "@/lib/content";

export const alt = `${hero.name} (${hero.nickname}) — ${hero.role}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social card in the site's neon palette, rendered at build time. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 88px",
          background: "radial-gradient(70% 60% at 85% 0%, rgba(255,42,109,0.28), transparent 70%), #07040d",
          color: "#ece9f5",
          fontFamily: "monospace",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 4, color: "#05d9e8" }}>{"// aka "}{hero.nickname.toLowerCase()}</div>
        <div style={{ display: "flex", marginTop: 18, fontSize: 112, fontWeight: 700, letterSpacing: -4, textTransform: "uppercase", lineHeight: 0.95 }}>
          {hero.name}
        </div>
        <div style={{ display: "flex", marginTop: 26, fontSize: 38, color: "#ff2a6d" }}>&gt; {hero.role}</div>
        <div
          style={{
            display: "flex",
            marginTop: 64,
            height: 4,
            width: "100%",
            background: "linear-gradient(90deg, #ff2a6d, #b84dff 55%, #05d9e8)",
            boxShadow: "0 0 24px rgba(255,42,109,0.6)",
          }}
        />
        <div style={{ display: "flex", marginTop: 28, fontSize: 26, color: "#9a93ad" }}>{hero.subtitle}</div>
      </div>
    ),
    size,
  );
}
