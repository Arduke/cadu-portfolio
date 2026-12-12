"use client";

import { useEffect, useRef, useState } from "react";
import { useContent } from "@/components/Content";
import { LOCALES, type Lang, baseline, fmt, links } from "@/lib/content";
import { copyEmail } from "@/lib/contact";
import { CATEGORIES, type LighthouseResponse, type Strategy } from "@/lib/lighthouse";
import { lenisRef } from "@/lib/lenis";
import { isTrackingDisabled, setTrackingDisabled } from "@/lib/tracking";

type Line = { id: number; kind: "in" | "out" | "err" | "ok" | "dim"; text: string; href?: string };

const USAGE = {
  help: "help",
  whoami: "whoami",
  ls: "ls cases",
  cat: "cat case_01",
  lighthouse: "lighthouse [mobile|desktop]",
  tracking: "tracking on|off",
  contact: "contact",
  mail: "mail",
  clear: "clear",
  exit: "exit",
} as const;
const NAMES = Object.keys(USAGE) as (keyof typeof USAGE)[];

const PROMPT = "guest@cadu:~$";

export default function Terminal({ onClose }: { onClose: () => void }) {
  const { cases, hero, lang, lighthouse, terminal: t, contact } = useContent();
  const [lines, setLines] = useState<Line[]>([
    { id: 0, kind: "dim", text: t.welcome },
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
    print("dim", fmt(t.fetching, { s }));
    try {
      const data = (await fetch(`/api/lighthouse?strategy=${s}`).then((r) => r.json())) as LighthouseResponse;
      if (data.ok) {
        const sum = CATEGORIES.map((c) => `${c.short.toLowerCase()} ${data.scores[c.id] ?? "–"}`).join(" · ");
        print("ok", `${s} · ${sum}`);
        print("dim", fmt(t.measured, { date: new Date(data.fetchTime).toLocaleString(LOCALES[lang as Lang]), v: data.lighthouseVersion }));
        return;
      }
      print("err", data.error);
    } catch {
      print("err", lighthouse.networkError);
    }
    const b = baseline[s];
    print("out", `${lighthouse.baselineSource} (${baseline.date}): ${CATEGORIES.map((c) => `${c.short.toLowerCase()} ${b[c.id]}`).join(" · ")}`);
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
        NAMES.forEach((n) => print("out", `${USAGE[n].padEnd(30)}${t.help[n]}`));
        break;
      case "whoami":
        print("ok", `${hero.name.toLowerCase()} (${hero.nickname.toLowerCase()}) — ${hero.role.toLowerCase()}`);
        print("out", hero.subtitle);
        break;
      case "ls":
        if (!arg) print("out", "cases/  contact  lighthouse");
        else if (arg === "cases" || arg === "cases/")
          cases.forEach((c, i) => print("out", `case_0${i + 1}.log   ${c.title}`));
        else print("err", fmt(t.noFile, { arg }));
        break;
      case "cat": {
        const m = arg.match(/^(?:cases\/)?case_0?(\d)(?:\.log)?$/);
        const c = m ? cases[Number(m[1]) - 1] : undefined;
        if (!c) {
          print("err", fmt(t.noCase, { arg: arg || t.missing }));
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
          print("ok", t.trackingOff);
        } else if (arg === "on") {
          setTrackingDisabled(false);
          print("ok", t.trackingOn);
        } else print("out", fmt(t.trackingIs, { state: isTrackingDisabled() ? "off" : "on" }));
        break;
      case "contact":
        links.forEach((l) => print("out", `${l.label.padEnd(10)}${l.href}`, l.href));
        print("out", `${contact.email.padEnd(10)}→ mail`);
        break;
      case "mail":
        copyEmail();
        onClose();
        break;
      case "clear":
        setLines([]);
        break;
      case "exit":
        onClose();
        break;
      case "sudo":
        print("err", t.sudo);
        break;
      default:
        print("err", fmt(t.notFound, { name }));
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
    } else if (e.key === "Tab" && !e.shiftKey && value.trim()) {
      // Completes a command; with an empty line Tab moves focus as usual.
      e.preventDefault();
      const hit = NAMES.filter((n) => n.startsWith(value.trim().toLowerCase()));
      if (hit.length === 1) setValue(`${hit[0]} `);
      else if (hit.length > 1) print("dim", hit.join("  "));
    }
  };

  const color = { in: "text-paper", out: "text-paper/80", err: "text-neon", ok: "text-signal-hot", dim: "text-mist" } as const;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.label}
      onKeyDown={(e) => {
        // Modal: Tab cycles inside the terminal.
        if (e.key !== "Tab" || e.defaultPrevented) return;
        const all = e.currentTarget.querySelectorAll<HTMLElement>("button,a[href],input");
        const edge = e.shiftKey ? all[0] : all[all.length - 1];
        if (document.activeElement !== edge) return;
        e.preventDefault();
        (e.shiftKey ? all[all.length - 1] : all[0]).focus();
      }}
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
            aria-label={t.command}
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
