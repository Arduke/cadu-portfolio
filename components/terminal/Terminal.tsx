"use client";

import { useEffect, useRef, useState } from "react";
import { cases, contact, hero, lighthouse } from "@/lib/content";
import { CATEGORIES, type LighthouseResponse, type Strategy } from "@/lib/lighthouse";
import { lenisRef } from "@/lib/lenis";
import { isTrackingDisabled, setTrackingDisabled } from "@/lib/tracking";

type Line = { id: number; kind: "in" | "out" | "err" | "ok" | "dim"; text: string; href?: string };

const COMMANDS: [string, string][] = [
  ["help", "list commands"],
  ["whoami", "who built this"],
  ["ls cases", "list the case studies"],
  ["cat case_01", "read a case (case_01, case_02)"],
  ["lighthouse [mobile|desktop]", "latest PageSpeed Insights scores"],
  ["tracking on|off", "toggle the fake GA4 session"],
  ["contact", "ways to reach me"],
  ["clear", "clear the screen"],
  ["exit", "close (or Esc)"],
];
const NAMES = ["help", "whoami", "ls", "cat", "lighthouse", "tracking", "contact", "clear", "exit"];

const PROMPT = "guest@cadu:~$";

export default function Terminal({ onClose }: { onClose: () => void }) {
  const [lines, setLines] = useState<Line[]>([
    { id: 0, kind: "dim", text: "cadu-os 1.0 · tty1 — type `help` for commands" },
  ]);
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const outRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const history = useRef<string[]>([]);
  const cursor = useRef(-1);
  const openedAt = useRef(0);

  const print = (kind: Line["kind"], text: string, href?: string) =>
    setLines((l) => [...l, { id: nextId.current++, kind, text, href }].slice(-200));

  useEffect(() => {
    openedAt.current = performance.now();
    const prev = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    lenisRef.current?.stop();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      lenisRef.current?.start();
      prev?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  useEffect(() => {
    outRef.current?.scrollTo({ top: outRef.current.scrollHeight });
  }, [lines]);

  const runLighthouse = async (s: Strategy) => {
    print("dim", `fetching /api/lighthouse?strategy=${s} …`);
    try {
      const data = (await fetch(`/api/lighthouse?strategy=${s}`).then((r) => r.json())) as LighthouseResponse;
      if (data.ok) {
        const sum = CATEGORIES.map((c) => `${c.short.toLowerCase()} ${data.scores[c.id] ?? "–"}`).join(" · ");
        print("ok", `${s} · ${sum}`);
        print("dim", `measured ${new Date(data.fetchTime).toLocaleString("en-GB")} · lighthouse ${data.lighthouseVersion}`);
        return;
      }
      print("err", data.error);
    } catch {
      print("err", "network error");
    }
    const b = lighthouse.baseline[s];
    print("out", `${lighthouse.baseline.source} (${lighthouse.baseline.date}): ${CATEGORIES.map((c) => `${c.short.toLowerCase()} ${b[c.id]}`).join(" · ")}`);
  };

  const exec = (raw: string) => {
    const cmd = raw.trim().replace(/\s+/g, " ");
    print("in", `${PROMPT} ${raw}`);
    if (!cmd) return;
    history.current = [cmd, ...history.current.filter((h) => h !== cmd)].slice(0, 50);
    const [name, ...args] = cmd.toLowerCase().split(" ");
    const arg = args.join(" ");

    switch (name) {
      case "help":
        COMMANDS.forEach(([c, d]) => print("out", `${c.padEnd(30)}${d}`));
        break;
      case "whoami":
        print("ok", `${hero.name.toLowerCase()} (${hero.nickname.toLowerCase()}) — ${hero.role.toLowerCase()}`);
        print("out", hero.subtitle);
        break;
      case "ls":
        if (!arg) print("out", "cases/  contact  lighthouse");
        else if (arg === "cases" || arg === "cases/")
          cases.forEach((c, i) => print("out", `case_0${i + 1}.log   ${c.title}`));
        else print("err", `ls: ${arg}: no such file or directory`);
        break;
      case "cat": {
        const m = arg.match(/^(?:cases\/)?case_0?(\d)(?:\.log)?$/);
        const c = m ? cases[Number(m[1]) - 1] : undefined;
        if (!c) {
          print("err", `cat: ${arg || "missing operand"}: try case_01 or case_02`);
          break;
        }
        print("ok", c.title);
        print("out", c.summary);
        c.points.forEach((p) => print("out", `  - ${p}`));
        print("dim", c.stack.map((s) => `#${s}`).join(" "));
        break;
      }
      case "lighthouse":
        void runLighthouse(arg === "desktop" ? "desktop" : "mobile");
        break;
      case "tracking":
        if (arg === "off") {
          setTrackingDisabled(true);
          print("ok", "tracking disabled — saved in localStorage");
        } else if (arg === "on") {
          setTrackingDisabled(false);
          print("ok", "tracking session started — watch the dataLayer panel");
        } else print("out", `tracking is ${isTrackingDisabled() ? "off" : "on (starts at the Data & analytics card)"}`);
        break;
      case "contact":
        contact.links.forEach((l) => print("out", `${l.label.padEnd(10)}${l.href.replace(/^mailto:/, "")}`, l.href));
        break;
      case "clear":
        setLines([]);
        break;
      case "exit":
        onClose();
        break;
      case "sudo":
        print("err", "nice try.");
        break;
      default:
        print("err", `command not found: ${name} — try help`);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      exec(value);
      setValue("");
      cursor.current = -1;
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const h = history.current;
      cursor.current = Math.max(-1, Math.min(h.length - 1, cursor.current + (e.key === "ArrowUp" ? 1 : -1)));
      setValue(cursor.current < 0 ? "" : h[cursor.current]);
    } else if (e.key === "Tab") {
      e.preventDefault();
      const hit = NAMES.filter((n) => n.startsWith(value.trim().toLowerCase()));
      if (value.trim() && hit.length === 1) setValue(`${hit[0]} `);
      else if (hit.length > 1) print("dim", hit.join("  "));
    }
  };

  const color = { in: "text-paper", out: "text-paper/80", err: "text-neon", ok: "text-signal-hot", dim: "text-mist" } as const;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Terminal"
      data-tracking-ui
      data-lenis-prevent
      className="term-drop fixed inset-x-0 top-0 z-[58] flex h-[min(62svh,560px)] flex-col border-b border-neon/60 bg-ink/95 font-mono text-[12px] shadow-[0_8px_40px_rgb(255_42_109/0.25)] md:text-[13px]"
      onMouseDown={(e) => {
        if (!(e.target as Element).closest("a")) {
          e.preventDefault();
          inputRef.current?.focus();
        }
      }}
    >
      <div className="flex items-center justify-between border-b border-line px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-mist md:px-6">
        <span>
          <span className="text-neon">●</span> tty1 · cadu-os
        </span>
        <button type="button" onClick={onClose} className="text-neon-hot hover:text-neon">
          [ esc ]
        </button>
      </div>
      <div ref={outRef} className="flex-1 overflow-y-auto px-4 py-3 leading-relaxed md:px-6">
        {lines.map((l) =>
          l.href ? (
            <p key={l.id} className={`whitespace-pre-wrap ${color[l.kind]}`}>
              <a href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="underline decoration-neon/50 underline-offset-2 hover:text-neon-hot">
                {l.text}
              </a>
            </p>
          ) : (
            <p key={l.id} className={`whitespace-pre-wrap break-words ${color[l.kind]}`}>
              {l.text}
            </p>
          ),
        )}
        <label className="flex items-center gap-2 text-paper">
          <span className="shrink-0 text-signal">{PROMPT}</span>
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => {
              // The ~ that opened the terminal can land here (dead key on ABNT2 keyboards).
              const v = e.target.value;
              setValue(performance.now() - openedAt.current < 800 ? v.replace(/[~`´^]/g, "") : v);
            }}
            onKeyDown={onKeyDown}
            aria-label="Command"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className="term-input min-w-0 flex-1 bg-transparent text-paper caret-neon"
          />
        </label>
      </div>
    </div>
  );
}
