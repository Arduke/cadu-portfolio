"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Decode from "@/components/Decode";
import { REPO_URL, buildInfo } from "@/lib/build";
import { useContent } from "@/components/Content";
import Hint from "@/components/Hint";
import { type Content, fmt } from "@/lib/content";
import {
  type PipelineResponse,
  type PipelineSnapshot,
  type Stage,
  type Status,
  formatDuration,
  groupStatus,
  isActive,
  seconds,
  timeAgo,
} from "@/lib/pipeline";

/** Poll fast while a run is moving, slowly once it's settled, never while off screen or in a hidden tab. */
const POLL_ACTIVE_MS = 5000;
const POLL_IDLE_MS = 60000;

const build = buildInfo();
const MY_SHA = process.env.NEXT_PUBLIC_COMMIT_SHA ?? "";

type Icon = Status | "here";

function StatusIcon({ status }: { status: Icon }) {
  const cls = "size-3.5 shrink-0 lg:size-4";
  switch (status) {
    case "success":
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" className={`${cls} pipe-pop text-signal`}>
          <circle cx="8" cy="8" r="7" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.4" />
          <path d="M4.9 8.3 7 10.4l4.2-4.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "failure":
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" className={`${cls} pipe-pop text-neon`}>
          <circle cx="8" cy="8" r="7" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.4" />
          <path d="m5.6 5.6 4.8 4.8m0-4.8-4.8 4.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "running":
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" className={`${cls} text-signal-hot motion-safe:animate-spin`}>
          <circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.8" />
          <path d="M8 1.7a6.3 6.3 0 0 1 6.3 6.3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "here":
      return (
        <span aria-hidden="true" className="relative flex size-3.5 shrink-0 items-center justify-center lg:size-4">
          <span className="absolute inset-0 rounded-full bg-signal-hot/50 motion-safe:animate-ping" />
          <span className="size-2 rounded-full bg-signal-hot shadow-[0_0_10px_#7df9ff]" />
        </span>
      );
    case "skipped":
    case "cancelled":
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" className={`${cls} text-mist`}>
          <circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="m4 12 8-8" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" className={`${cls} text-mist`}>
          <circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.4 2.6" />
        </svg>
      );
  }
}

type T = Content["pipeline"];

const frame = (s: Icon) =>
  s === "success"
    ? "border-signal/45"
    : s === "failure"
      ? "border-neon/80 bg-neon/[0.06]"
      : s === "running" || s === "here"
        ? "border-signal-hot/70"
        : s === "skipped" || s === "cancelled"
          ? "border-line opacity-60"
          : "border-line";

/** One box of the graph. The <li> is the thread's anchor (never animated); the inner box is what reveals. */
function Node({ status, title, meta, detail, href, wide, children }: {
  status: Icon;
  title: string;
  meta?: string;
  detail?: ReactNode;
  href?: string | null;
  wide?: boolean;
  children?: ReactNode;
}) {
  const { say } = useContent().pipeline;
  const box = `chamfer relative flex size-full border bg-panel/85 transition-colors duration-500 ${frame(status)}`;
  const body = children ?? (
    <div className="flex size-full items-center gap-3 px-3 lg:px-4">
      <StatusIcon key={status} status={status} />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-2 font-mono text-[11px] uppercase tracking-wider text-paper lg:text-xs">
          <span className="truncate">{title}</span>
          {meta && <span className="shrink-0 normal-case tabular-nums tracking-normal text-mist">{meta}</span>}
        </p>
        <p className="truncate font-mono text-[10px] text-mist lg:mt-1 lg:text-[11px]">
          <span className="sr-only">{say[status]} · </span>
          {detail}
        </p>
      </div>
    </div>
  );
  return (
    <li
      data-anchor="pipe-node"
      className={wide ? "h-[68px] w-full shrink-0 lg:h-[212px] lg:w-[min(250px,22vw)]" : "h-[48px] w-full max-lg:low:h-[44px] lg:h-[92px] lg:min-w-0 lg:flex-1"}
    >
      <div data-pipe-node className="relative size-full">
        {/* Glow outside the chamfer's clip-path; only its opacity animates. */}
        {status === "running" || status === "here" ? (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 shadow-[0_0_22px_rgb(125_249_255/0.28)] motion-safe:animate-pulse" />
        ) : null}
        {href && !children ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={`${box} hover:border-signal-hot`}>
            {body}
          </a>
        ) : (
          <div className={box}>{body}</div>
        )}
      </div>
    </li>
  );
}

const stageTime = (s: Stage, now: number) => (s.status === "skipped" || s.status === "pending" ? undefined : formatDuration(seconds(s.startedAt, s.completedAt, now)));

/** What this very page is, relative to the latest run: the recursion. */
function here(snap: PipelineSnapshot | null, t: T["here"]): { status: Icon; detail: string } {
  if (!MY_SHA) return { status: "skipped", detail: t.local };
  if (!snap) return { status: "pending", detail: `${build.version} · ${build.sha}` };
  const mine = snap.run.sha === MY_SHA;
  if (mine) return { status: "here", detail: fmt(t.run, { v: build.version, n: snap.run.number }) };
  if (isActive(snap.run.status)) return { status: "queued", detail: fmt(t.replaced, { v: build.version }) };
  if (snap.deploy.status === "success") return { status: "running", detail: t.newer };
  return { status: "success", detail: fmt(t.blocked, { v: build.version }) };
}

function narrate(res: PipelineResponse | null, now: number, t: T): { text: string; tone: "ok" | "err" | "dim" | "live" } {
  const { log } = t;
  if (!res) return { text: log.loading, tone: "dim" };
  if (!res.ok) return { text: fmt(log.offline, { error: res.error }), tone: "err" };
  const all = [...res.checks, res.gate, res.release, res.deploy];
  const failed = all.find((s) => s.status === "failure");
  const running = all.find((s) => s.status === "running");
  const n = res.run.number;
  const total = formatDuration(seconds(res.run.startedAt, isActive(res.run.status) ? null : res.run.updatedAt, now));
  const stale = res.stale ? log.cached : "";
  if (failed) return { text: fmt(log.failed, { name: failed.name }) + stale, tone: "err" };
  if (isActive(res.run.status)) {
    const what = running ? `${running.name}: ${running.step ?? t.detail.starting}` : log.waiting;
    return { text: fmt(log.active, { n, what, total }) + stale, tone: "live" };
  }
  if (res.run.status === "success") {
    const v = res.version ?? res.latestVersion ?? "—";
    const text = res.version
      ? fmt(log.released, { total, v }) + (res.run.sha === MY_SHA ? log.reading : "")
      : fmt(log.unreleased, { total, v });
    return { text: text + stale, tone: "ok" };
  }
  return { text: fmt(log.other, { n, status: t.say[res.run.status] }) + stale, tone: "dim" };
}

export default function Pipeline() {
  const { pipeline } = useContent();
  const sectionRef = useRef<HTMLElement>(null);
  const [res, setRes] = useState<PipelineResponse | null>(null);
  const [now, setNow] = useState(0);
  const inView = useRef(false);

  // First fetch as the section approaches, never on page load; then poll, but only while it's on screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    let started = false;
    let cancelled = false;
    let timer = 0;
    let due = false;

    const load = async () => {
      window.clearTimeout(timer);
      due = false;
      let data: PipelineResponse;
      try {
        data = (await fetch("/api/pipeline", { cache: "no-store" }).then((r) => r.json())) as PipelineResponse;
      } catch {
        data = { ok: false, code: "upstream", error: "network error" };
      }
      if (cancelled) return;
      setRes((prev) => (data.ok || !prev?.ok ? data : prev));
      setNow(Date.now());
      const wait = data.ok && isActive(data.run.status) ? POLL_ACTIVE_MS : POLL_IDLE_MS;
      timer = window.setTimeout(() => {
        if (inView.current && document.visibilityState === "visible") void load();
        else due = true; // refresh as soon as the section is back on screen
      }, wait);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        inView.current = e.isIntersecting;
        if (!e.isIntersecting) return;
        if (!started) {
          started = true;
          void load();
        } else if (due) void load();
      },
      { rootMargin: "50% 0px" },
    );
    io.observe(el);
    const onVisible = () => {
      if (document.visibilityState === "visible" && inView.current && due) void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisible);
      window.clearTimeout(timer);
    };
  }, []);

  // Live clocks for whatever is running, one tick a second.
  const snap = res?.ok ? res : null;
  const moving = !!snap && isActive(snap.run.status);
  useEffect(() => {
    if (!moving) return;
    const id = window.setInterval(() => {
      if (inView.current) setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [moving]);

  const S = pipeline.stages;
  const checks = snap?.checks ?? (["lint", "typecheck", "test", "build", "audit"] as const).map((name) => ({ name, status: "pending" as Status, startedAt: null, completedAt: null, url: null, step: null }));
  const checksStatus = snap ? groupStatus(snap.checks) : "pending";
  const checksTime = snap
    ? formatDuration(
        Math.max(0, ...snap.checks.map((c) => seconds(c.startedAt, c.completedAt, now) ?? 0)),
      )
    : undefined;
  const me = here(snap, pipeline.here);
  const line = narrate(res, now, pipeline);
  const offline = res && !res.ok;

  const stageDetail = (s: Stage | undefined, done: string, idle = pipeline.say.pending) => {
    const d = pipeline.detail;
    if (!s) return offline ? d.offline : "…";
    if (s.status === "running") return s.step ?? d.starting;
    if (s.status === "failure") return s.step ? fmt(d.failedAt, { step: s.step }) : pipeline.say.failure;
    if (s.status === "success") return done;
    if (s.status === "skipped") return d.blocked;
    if (s.status === "cancelled") return pipeline.say.cancelled;
    return idle;
  };

  return (
    <section
      ref={sectionRef}
      data-section="pipeline"
      className="relative z-10 h-svh overflow-hidden px-6 pt-[8svh] md:px-12 md:pt-[10svh] low:pt-[max(8svh,3.5rem)] lg:px-20"
    >
      <div data-pipe-reveal="head">
        <p className="eyebrow mb-3 md:mb-4 low:mb-2">{`// 05 — ${pipeline.eyebrow}`}</p>
        <h2 className="type-heading max-w-[18ch] text-[clamp(2rem,5vw,4.5rem)] low:max-w-none low:text-[min(5vw,7.5svh)]">
          <Decode text={pipeline.title} />
          <Hint id="pipeline" text={pipeline.hint} side="bottom" />
        </h2>
        <p className="mt-4 hidden max-w-[62ch] text-base leading-relaxed text-mist md:block low:mt-3 low:max-w-[90ch] low:text-sm low:leading-snug">{pipeline.body}</p>
      </div>

      <p data-pipe-reveal="meta" className="mt-4 h-9 overflow-hidden font-mono text-[11px] leading-[18px] text-mist md:mt-8 md:h-5 md:truncate md:text-xs low:mt-4">
        {snap ? (
          <>
            <a data-track="pipeline_run" href={snap.run.url} target="_blank" rel="noopener noreferrer" className="text-signal hover:text-signal-hot">
              run #{snap.run.number}
              {snap.run.attempt > 1 ? ` ${fmt(pipeline.attempt, { n: snap.run.attempt })}` : ""}
            </a>
            {" · "}
            {snap.pr ? (
              <a href={snap.pr.url} target="_blank" rel="noopener noreferrer" className="text-paper/85 hover:text-signal-hot">
                #{snap.pr.number} {snap.pr.title}
              </a>
            ) : (
              <span className="text-paper/85">{snap.run.title}</span>
            )}
            {" · "}
            <a href={`${REPO_URL}/commit/${snap.run.sha}`} target="_blank" rel="noopener noreferrer" className="hover:text-signal-hot">
              {snap.run.sha.slice(0, 7)}
            </a>
            {" · "}
            {timeAgo(snap.run.startedAt, now, pipeline.ago)}
          </>
        ) : (
          <a data-track="pipeline_workflow" href={`${REPO_URL}/actions/workflows/pipeline.yml`} target="_blank" rel="noopener noreferrer" className="hover:text-signal-hot">
            github actions · pipeline.yml · main
          </a>
        )}
      </p>

      {/* Five boxes; the thread draws the four edges between them. */}
      <ol aria-label={pipeline.listLabel} className="mt-4 flex flex-col gap-[14px] md:mt-6 low:mt-2 max-lg:low:gap-2.5 lg:mt-16 lg:low:mt-8 lg:flex-row lg:items-center lg:gap-[clamp(28px,3.4vw,60px)]">
        <Node status={checksStatus} title={S.checks} wide>
          <div className="flex size-full flex-col px-3 py-2 lg:px-4 lg:py-3">
            <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-paper lg:text-xs">
              <StatusIcon key={checksStatus} status={checksStatus} />
              <span className="flex-1">{S.checks}</span>
              <span className="normal-case tabular-nums tracking-normal text-mist">{checksTime}</span>
            </p>
            <ul className="mt-2 grid flex-1 grid-cols-5 gap-1 lg:mt-3 lg:grid-cols-1 lg:gap-0">
              {checks.map((c) => (
                <li key={c.name} className="min-w-0">
                  <a
                    href={c.url ?? `${REPO_URL}/actions`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={c.step ? `${c.name}: ${c.step}` : c.name}
                    className="flex h-full items-center gap-1.5 font-mono text-[10px] text-paper/85 hover:text-signal-hot lg:justify-between lg:text-[11.5px]"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 lg:gap-2">
                      <StatusIcon key={c.status} status={c.status} />
                      <span className="truncate">{c.name}</span>
                      <span className="sr-only"> {pipeline.say[c.status]}</span>
                    </span>
                    <span className="hidden tabular-nums text-mist lg:inline">{stageTime(c, now) ?? ""}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Node>

        <Node
          status={snap?.gate.status ?? "pending"}
          title={S.gate}
          meta={snap ? stageTime(snap.gate, now) : undefined}
          detail={stageDetail(snap?.gate, pipeline.detail.green)}
          href={snap?.gate.url}
        />
        <Node
          status={snap?.release.status ?? "pending"}
          title={S.release}
          meta={snap ? stageTime(snap.release, now) : undefined}
          detail={
            snap?.release.status === "success"
              ? snap.version
                ? fmt(pipeline.detail.tagged, { v: snap.version })
                : fmt(pipeline.detail.noBump, { v: snap.latestVersion ?? "—" })
              : stageDetail(snap?.release, "")
          }
          href={snap?.version ? `${REPO_URL}/releases/tag/${snap.version}` : snap?.release.url}
        />
        <Node
          status={snap?.deploy.status ?? "pending"}
          title={S.deploy}
          meta={snap ? stageTime(snap.deploy, now) : undefined}
          detail={stageDetail(snap?.deploy, pipeline.detail.deployed)}
          href={snap?.deploy.url}
        />
        <Node
          status={me.status}
          title={S.live}
          detail={me.detail}
          href={me.status === "running" ? undefined : build.href}
        >
          {me.status === "running" ? (
            <button type="button" onClick={() => window.location.reload()} className="flex size-full items-center gap-3 px-3 text-left hover:text-signal-hot lg:px-4">
              <StatusIcon status="running" />
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-[11px] uppercase tracking-wider text-paper lg:text-xs">{S.live}</span>
                <span className="block truncate font-mono text-[10px] text-signal-hot lg:mt-1 lg:text-[11px]">{me.detail} ↻</span>
              </span>
            </button>
          ) : undefined}
        </Node>
      </ol>

      <p
        data-pipe-reveal="log"
        className={`mt-5 h-5 truncate font-mono text-[11px] md:mt-8 low:mt-3 lg:mt-14 lg:low:mt-8 md:text-xs ${
          line.tone === "ok" ? "text-signal-hot" : line.tone === "err" ? "text-neon" : line.tone === "live" ? "text-paper/90" : "text-mist"
        }`}
      >
        {line.text}
      </p>
    </section>
  );
}
