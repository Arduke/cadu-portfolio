"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useContent } from "@/components/Content";
import { type Auction, BID_TIMEOUT, type Bid, type Load, STEPS, runAuction } from "@/lib/ad-lab";
import { LOCALES, type Lang, fmt } from "@/lib/content";
import { lenisRef } from "@/lib/lenis";
import { type AdError, runAd } from "./run";

/** The auction's axis runs a little past the time limit, so late bids are visible. */
const AXIS = 1200;

/** The loading race replays in slow motion when the real one was too quick to follow. */
const MIN_REPLAY = 1600;

type Ad = {
  load: Load | null;
  stall: number | null;
  seen: number | null;
  error: AdError | null;
};
const WAITING: Ad = { load: null, stall: null, seen: null, error: null };

function useLab() {
  const { lang, adLab: t, hero } = useContent();
  const number = (n: number, digits: number) =>
    n.toLocaleString(LOCALES[lang as Lang], { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return {
    t,
    time: (ms: number) => (Math.round(ms) < 1000 ? `${Math.round(ms)} ms` : fmt(hero.seconds, { s: number(ms / 1000, 1) })),
    money: (usd: number, digits = 2) => `US$\u00a0${number(usd, digits)}`,
    kb: (bytes: number) => `${number(bytes / 1024, 0)} KB`,
  };
}

/** A live ad load, measured, next to a simulated auction. Opens from case 01. */
export default function AdLab({ onClose }: { onClose: () => void }) {
  const { ui, adLab: t } = useContent();
  const ref = useRef<HTMLDialogElement>(null);
  const [run, setRun] = useState(1);

  // Layout effect: its cleanup runs while the dialog is still in the page, so
  // close() can hand the focus back to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    lenisRef.current?.stop();
    return () => {
      dialog?.close();
      lenisRef.current?.start();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="ad-lab-title"
      data-tracking-ui
      data-lenis-prevent
      // Not onClose: the cleanup above also closes it, and StrictMode runs that once on mount.
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // The page's own shortcuts (~ for the terminal) stay out of the dialog.
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="ad-lab m-auto max-h-[94svh] w-[min(1060px,calc(100vw-16px))] max-w-none overflow-y-auto overscroll-contain border border-neon/60 bg-ink text-paper backdrop:bg-ink/80"
    >
      <div className="p-3 min-[360px]:p-4 md:px-7 md:py-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="ad-lab-title" className="type-heading text-2xl md:text-3xl">
              {t.title}
            </h2>
            <p className="mt-2 max-w-[68ch] text-[14px] lg:max-w-[110ch] leading-snug text-paper/80">{t.intro}</p>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 py-1 font-mono text-[12px] text-neon-hot hover:text-paper">
            {ui.close}
          </button>
        </div>
        <Run key={run} rerun={run > 1} again={() => setRun((n) => n + 1)} />
      </div>
    </dialog>
  );
}

/** One run. Remounted (by key) for every new one, so nothing carries over. */
function Run({ rerun, again }: { rerun: boolean; again: () => void }) {
  const { t, time, kb } = useLab();
  const [ad, setAd] = useState<Ad>(WAITING);
  const [auction] = useState(() => runAuction());
  const [elapsed, setElapsed] = useState(0);
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => () => stop.current?.(), []);

  // The auction plays in real time: each bid shows up when it "arrives".
  useEffect(() => {
    const timers = [...auction.bids.map((b) => b.ms), AXIS].map((ms) =>
      window.setTimeout(() => setElapsed((e) => Math.max(e, ms)), ms),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [auction]);

  const start = (frame: HTMLIFrameElement) => {
    stop.current?.();
    stop.current = runAd(frame, (e) =>
      setAd((prev) => {
        if (e.type === "loaded") return { ...prev, load: e.load, stall: e.stall };
        if (e.type === "seen") return { ...prev, seen: e.ms };
        return { ...prev, error: e.why };
      }),
    );
  };

  const { load, error } = ad;
  const pending = error ? "–" : "…";
  const weight = load && (load.bytes ? kb(load.bytes) : t.cached);
  const stall = load && (ad.stall === null ? t.unknown : ad.stall ? time(ad.stall) : t.none);

  return (
    <>
      <Verdict auction={auction} done={elapsed >= AXIS} />
      <div className="mt-5 grid gap-x-8 gap-y-6 md:grid-cols-[300px_minmax(0,1fr)]">
        <div className="min-w-0">
          <Label text={t.adLabel} tag={t.real} real />
          <div className="relative mx-auto mt-2 h-[250px] w-[300px] bg-panel md:mx-0">
            <iframe
              src="/ad-lab.html"
              title={t.adLabel}
              width={300}
              height={250}
              onLoad={(e) => start(e.currentTarget)}
              className="block border-0"
            />
            {!load && (
              <p className="absolute inset-0 flex items-center justify-center bg-panel p-6 text-center text-[14px] leading-snug text-paper/90">
                {error ? t.errors[error] : t.loading}
              </p>
            )}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
            <Metric label={t.metrics.shown} value={load ? time(load.total) : pending} />
            <Metric label={t.metrics.seen} value={ad.seen === null ? pending : time(ad.seen)} />
            <Metric label={t.metrics.weight} value={weight ?? pending} />
            <Metric label={t.metrics.stall} value={stall ?? pending} />
          </dl>
        </div>

        <div className="min-w-0 space-y-6">
          <section>
            <Label text={t.raceTitle} tag={t.real} real />
            <Race load={load} />
          </section>
          <section>
            <Label text={t.auctionTitle} tag={t.simulated} />
            <AuctionBoard auction={auction} elapsed={elapsed} />
          </section>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-4 border-t border-line pt-4 md:flex-row md:items-end md:justify-between">
        {/* Room for the lines that arrive later, so the dialog doesn't jump. */}
        <div role="status" className="min-h-[9em] max-w-[78ch] space-y-1.5 text-[14px] leading-snug md:min-h-[4.6em]">
          {elapsed >= AXIS && <AuctionSummary auction={auction} />}
          {load && <p>{fmt(t.summary, { total: time(load.total), step: t.steps[load.slowest], ms: time(load.slowestMs) })}</p>}
        </div>
        <button
          type="button"
          data-track="adlab_rerun"
          // The button pressed for this run went away with the previous one; keep the focus here.
          autoFocus={rerun}
          onClick={again}
          className="chamfer shrink-0 self-start border border-neon bg-neon/15 px-4 py-2.5 font-mono text-xs uppercase tracking-wider text-neon-hot transition-colors hover:bg-neon/30 md:self-auto"
        >
          {t.again}
        </button>
      </div>
      <p className="mt-3 text-[12px] leading-snug text-mist">{t.note}</p>
    </>
  );
}

/** The teaser asked what the visitor is worth, so the answer sits on top. Bids are per thousand views. */
function Verdict({ auction: { winner }, done }: { auction: Auction; done: boolean }) {
  const { t, money } = useLab();
  return (
    <p role="status" className={`mt-3 min-h-[2.4em] text-xl font-medium leading-tight md:min-h-[1.2em] md:text-2xl ${done ? "text-signal-hot" : "text-mist"}`}>
      {!done ? t.bidding : winner ? fmt(t.sold, { price: money(winner.cpm! / 1000, 4) }) : t.unsold}{" "}
      <span className="inline-block border border-neon/60 px-1.5 py-px align-middle font-mono text-[11px] font-normal text-neon-hot">{t.simulated}</span>
    </p>
  );
}

function Label({ text, tag, real }: { text: string; tag: string; real?: boolean }) {
  return (
    <h3 className="flex items-center gap-2.5 font-mono text-[12px] text-paper">
      {text}
      <span className={`border px-1.5 py-px text-[11px] ${real ? "border-signal/60 text-signal-hot" : "border-neon/60 text-neon-hot"}`}>
        {tag}
      </span>
    </h3>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] leading-tight text-mist">{label}</dt>
      <dd className="mt-1 font-mono text-lg leading-none text-signal-hot">{value}</dd>
    </div>
  );
}

/** The load as a timeline, replayed once it has been measured. */
function Race({ load }: { load: Load | null }) {
  const { t, time } = useLab();
  const slowdown = load ? Math.max(1, MIN_REPLAY / load.total) : 1;
  return (
    <ul className="mt-2">
      {STEPS.map((step) => {
        const spans = load?.rows.find((r) => r.step === step)?.spans ?? [];
        const longest = Math.max(0, ...spans.map((s) => s.end - s.start));
        const slow = load?.slowest === step;
        return (
          <li key={step} className="grid h-[22px] grid-cols-[9.8em_minmax(0,1fr)_5em] items-center gap-3 text-[12px]">
            <span className="truncate">{t.steps[step]}</span>
            <span aria-hidden="true" className="relative h-2.5 bg-panel">
              {load &&
                spans.map((s, i) => (
                  <span
                    key={i}
                    className={`lab-bar absolute inset-y-0 min-w-[2px] ${slow ? "bg-neon" : "bg-signal"}`}
                    style={{
                      left: `${(s.start / load.total) * 100}%`,
                      width: `${((s.end - s.start) / load.total) * 100}%`,
                      animationDelay: `${s.start * slowdown}ms`,
                      animationDuration: `${(s.end - s.start) * slowdown}ms`,
                    }}
                  />
                ))}
            </span>
            <span className={`text-right font-mono ${slow ? "text-neon-hot" : "text-mist"}`}>
              {spans.length ? (longest < 1 ? t.cached : time(longest)) : load && "–"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function AuctionBoard({ auction, elapsed }: { auction: Auction; elapsed: number }) {
  const { t, time, money } = useLab();
  const result = (b: Bid) => {
    if (elapsed < b.ms) return "…";
    if (b.cpm === null) return t.noBid;
    return b.late ? fmt(t.late, { price: money(b.cpm) }) : money(b.cpm);
  };
  return (
    <>
      <ul className="mt-2">
        {auction.bids.map((b) => {
          const won = elapsed >= AXIS && auction.winner === b;
          const out = elapsed >= b.ms && (b.late || b.cpm === null);
          return (
            <li key={b.bidder} className="grid h-[22px] grid-cols-[6em_minmax(0,1fr)_11.5em] items-center gap-3 text-[12px]">
              <span className={`whitespace-nowrap ${won ? "text-signal-hot" : ""}`}>{b.bidder}</span>
              <span aria-hidden="true" className="relative h-2.5 bg-panel">
                <span
                  className={`lab-bar absolute inset-y-0 left-0 ${won ? "bg-signal" : out ? "bg-mist/50" : "bg-signal/45"}`}
                  style={{ width: `${(b.ms / AXIS) * 100}%`, animationDuration: `${b.ms}ms` }}
                />
                <span className="absolute -inset-y-1.5 w-px bg-neon" style={{ left: `${(BID_TIMEOUT / AXIS) * 100}%` }} />
              </span>
              <span className={`whitespace-nowrap text-right font-mono ${won ? "text-signal-hot" : "text-mist"}`}>
                {won && <span aria-hidden="true">★ </span>}
                {result(b)}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-[12px] leading-snug text-mist">{fmt(t.auctionNote, { limit: time(BID_TIMEOUT) })}</p>
    </>
  );
}

function AuctionSummary({ auction: { winner, missed } }: { auction: Auction }) {
  const { t, time, money } = useLab();
  return (
    <p>
      {winner ? fmt(t.winner, { name: winner.bidder, price: money(winner.cpm!) }) : t.noWinner}
      {missed && ` ${fmt(t.missed, { name: missed.bidder, price: money(missed.cpm!), ms: time(missed.ms) })}`}
    </p>
  );
}
