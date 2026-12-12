"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";

import Header from "./Header";
import Thread from "./Thread";
import { useContent } from "./Content";
import Hero from "./sections/Hero";
import Value from "./sections/Value";
import Core from "./sections/Core";
import Cases from "./sections/Cases";
import Lighthouse from "./sections/Lighthouse";
import Pipeline from "./sections/Pipeline";
import Contact from "./sections/Contact";
import Extras from "./Extras";
import * as G from "@/lib/geometry";
import { lenisRef } from "@/lib/lenis";
import { isMotionPaused } from "@/lib/motion";
import { registerTour } from "@/lib/tour";
import { SECTIONS, type SectionKey, isSection, registerGo, setCurrentSection } from "@/lib/nav";

gsap.registerPlugin(ScrollTrigger, MorphSVGPlugin);

/**
 * How long each section stays pinned, in viewport heights. While a section is
 * pinned its layout is frozen in the viewport, so the thread (which lives in a
 * fixed, viewport-sized SVG) can line up with its anchors exactly. Between
 * pins, the thread morphs while the next section scrolls in.
 */
const PINS: Record<SectionKey, number> = { hero: 0.5, value: 0.6, core: 1.3, cases: 1.3, lighthouse: 0.6, pipeline: 0.6, contact: 0.5 };
type Key = SectionKey;
const KEYS = SECTIONS;

/** Seconds the thread takes to catch up with the scrollbar. */
const SCRUB = 1;

/**
 * Where the page may rest, as [from, to] fractions of each section's pin.
 * Inside a range scrolling is free; outside, the thread is mid-morph and the
 * page snaps on to the next range. Sections with two states have two ranges.
 * Keep the ranges short: scrolling inside one changes nothing on screen, so a
 * long one feels like pedalling in a low gear.
 */
const RESTS: Record<Key, [number, number][]> = {
  hero: [[0, 0]],
  value: [[0.85, 1]],
  core: [[0.26, 0.3], [0.9, 1]],
  cases: [[0, 0.08], [0.92, 1]],
  lighthouse: [[0.85, 1]],
  pipeline: [[0.85, 1]],
  contact: [[0.75, 1]],
};

/** Where the menu and keyboard focus land in each section, as a fraction of its pin: everything revealed, inside a rest. */
const LAND: Record<Key, number> = { hero: 0, value: 0.95, core: 0.95, cases: 0.04, lighthouse: 0.92, pipeline: 0.92, contact: 1 };

/** Share of a transition to scroll before it completes instead of returning. */
const SNAP_COMMIT = 0.06;

type Span = { s: number; e: number; L: number };

export default function Experience() {
  const { ui } = useContent();
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const pulseRef = useRef<SVGGElement>(null);
  const packetRef = useRef<SVGUseElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const svg = svgRef.current;
    const path = pathRef.current;
    const pulseG = pulseRef.current;
    const packet = packetRef.current;
    if (!root || !svg || !path || !pulseG || !packet) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ScrollTrigger.config({ ignoreMobileResize: true });

    const q = <T extends Element = HTMLElement>(sel: string) => Array.from(root.querySelectorAll<T>(sel));
    const one = <T extends Element = HTMLElement>(sel: string) => {
      const el = root.querySelector<T>(sel);
      if (!el) throw new Error(`Missing element: ${sel}`);
      return el;
    };
    const section = (k: Key) => one(`[data-section="${k}"]`);

    /* ---------------- Hero pulse oscillation ----------------
       A scaleY flutter around the pulse's baseline. Its strength (`amp`) is
       scrubbed to 0 by the master timeline as the pulse becomes the divider. */
    // Scaling the whole <svg> with a CSS transform keeps the flutter on the
    // compositor; an SVG transform attribute would repaint the layer every frame.
    const amp = { v: 1 };
    let pulseY = 0;
    let fluttering = false;
    const pulseTick = (time: number) => {
      if (reduce || amp.v <= 0.001 || isMotionPaused()) {
        if (fluttering) {
          svg.style.transform = "";
          svg.style.willChange = "";
          fluttering = false;
        }
        return;
      }
      if (!fluttering) {
        svg.style.willChange = "transform";
        fluttering = true;
      }
      const s = 1 + Math.sin(time * 4.4) * Math.sin(time * 1.3 + 0.8) * 0.6 * amp.v;
      svg.style.transformOrigin = `0 ${pulseY}px`;
      svg.style.transform = `scaleY(${s.toFixed(3)})`;
    };
    gsap.ticker.add(pulseTick);

    // Draw the hero pulse straight away; the full timeline is built later.
    {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const d = one('[data-anchor="hero-divider"]').getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.style.height = `${H}px`;
      pulseY = d.top;
      path.setAttribute("d", G.pulse(W / 2, d.top, Math.min(460, W * 0.62), Math.min(48, H * 0.055)));
    }

    /* ---------------- Hero intro (pins are created later, in init) ---------------- */
    const pins = {} as Record<Key, ScrollTrigger>;
    // Reveals fade with opacity only, never visibility: the text has to stay in
    // the accessibility tree and the links focusable wherever the page is scrolled.
    const ctx = gsap.context(() => {
      // The one orchestrated load moment: the trace is already pulsing on a
      // dark screen; the words rise out of their clip boxes around it.
      if (!reduce) {
        // The headline lines rise via CSS (globals.css) so they never wait for JS.
        gsap.fromTo("[data-header]", { opacity: 0 }, { opacity: 1, duration: 1, delay: 1.3 });
      }
    }, root);

    /* ---------------- Master timeline ----------------
       One paused timeline whose time unit is *scroll pixels*. Every morph and
       content transition is placed at the absolute scroll offset where it
       should happen, and a scrubbed playhead (below) seeks it. One
       timeline means ordering is always correct, even on fast scrubs. */
    // Runs a step of the setup in a new task, so the browser can paint and
    // handle input between steps.
    const timers = new Set<number>();
    const later = (cb: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        if (!cancelled) cb();
      }, 0);
      timers.add(id);
    };

    let master: gsap.core.Timeline | null = null;
    const playhead = { p: 0 };
    let maxScroll = 1;
    const render = () => master?.seek(playhead.p * maxScroll, false);

    const build = () => {
      // Rewind first, so the rebuild never records half-animated start values.
      master?.progress(0, true).kill();

      const W = window.innerWidth;
      const H = window.innerHeight;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.style.height = `${H}px`;

      // Rect of an anchor relative to its section = its viewport rect while pinned.
      const rel = (el: Element, k: Key): G.Rect => {
        const s = section(k).getBoundingClientRect();
        const r = el.getBoundingClientRect();
        return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
      };
      const anchor = (name: string, k: Key) => rel(one(`[data-anchor="${name}"]`), k);

      /* ---- Keyframe shapes ---- */
      const div = anchor("hero-divider", "hero");
      const vl = anchor("value-line", "value");
      const gr = anchor("core-graph", "core");
      const c1 = anchor("case-1", "cases");
      const c2 = anchor("case-2", "cases");
      const btnCenters: G.Pt[] = q("[data-anchor='btn']").map((el) => {
        const r = rel(el, "contact");
        return [r.x + r.w / 2, r.y + r.h / 2];
      });
      const btnR = rel(one("[data-anchor='btn']"), "contact").w / 2;
      const gaugeCenters: G.Pt[] = q("[data-anchor='gauge']").map((el) => {
        const r = rel(el, "lighthouse");
        return [r.x + r.w / 2, r.y + r.h / 2];
      });
      const gaugeR = rel(one("[data-anchor='gauge']"), "lighthouse").w / 2;
      const pipeNodes = q("[data-anchor='pipe-node']").map((el) => rel(el, "pipeline"));
      const ringCx = btnCenters.reduce((a, p) => a + p[0], 0) / btnCenters.length;
      const ringCy = btnCenters[0][1];
      const base = Math.min(W, H);
      const vx = vl.x + vl.w / 2;
      const chamfer = W < 768 ? 12 : 20;

      pulseY = div.y;
      const S = {
        pulse: G.pulse(W / 2, div.y, Math.min(460, W * 0.62), Math.min(48, H * 0.055)),
        divider: G.hline(div.x, div.x + div.w, div.y),
        bend: G.bend(div.x + (vx - div.x) * 0.35, H * 0.32, vx, Math.min(90, W * 0.12), H + 40),
        vline: G.vline(vx, vl.y, vl.y + vl.h),
        split: G.parallelV(vx, vl.y - H * 0.08, vl.y + vl.h, Math.min(28, W * 0.04)),
        waterfall: G.waterfall(gr),
        graph: G.graph(gr),
        collapse: G.hline(W * 0.3, W * 0.7, H * 0.5),
        frame1: G.frame(c1, chamfer),
        frame2: G.frame(c2, chamfer),
        dashes: G.dashesAt(gaugeCenters, gaugeR),
        gauges: G.ringsAt(gaugeCenters, gaugeR),
        pipe: G.connectors(pipeNodes),
        dot: G.rings(ringCx, ringCy, [1.5, 1.5, 1.5, 1.5]),
        rings: G.rings(ringCx, ringCy, [0.05, 0.1, 0.16, 0.23].map((f) => f * base)),
        buttons: G.ringsAt(btnCenters, btnR),
      };

      /* ---- Scroll spans ---- */
      const span = (k: Key): Span => ({ s: pins[k].start, e: pins[k].end, L: pins[k].end - pins[k].start });
      const h = span("hero"), v = span("value"), c = span("core"), k = span("cases"), l = span("lighthouse"), p = span("pipeline"), f = span("contact");
      const at = (p: Span, t: number) => p.s + p.L * t;
      const mid = (a: number, b: number) => a + (b - a) / 2;

      path.setAttribute("d", S.pulse);
      amp.v = 1;

      const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
      const morph = (shape: string, from: number, to: number, ease = "power1.inOut") =>
        // map:"complexity" — every subpath has equal complexity, and the stable
        // sort keeps subpath i paired with subpath i across every shape.
        tl.to(path, { morphSVG: { shape, map: "complexity" }, duration: Math.max(to - from, 1), ease }, from);

      /* 1 · Hero: the pulse stops oscillating and stretches into the divider. */
      tl.to(amp, { v: 0, duration: h.L * 0.45 }, h.s);
      morph(S.divider, at(h, 0.05), at(h, 0.7), "power2.inOut");
      tl.fromTo(q("[data-hero-hint]"), { opacity: 1 }, { opacity: 0, duration: h.L * 0.2 }, h.s);

      /* 2 · Divider bends downward into the vertical timeline. */
      const hv = mid(h.e, v.s);
      morph(S.bend, h.e, hv, "power1.in");
      morph(S.vline, hv, v.s, "power2.out");
      tl.fromTo(q("[data-reveal='value-left'] > *"), { x: -36, opacity: 0 }, { x: 0, opacity: 1, duration: v.L * 0.3, stagger: v.L * 0.07 }, at(v, 0.02));
      tl.fromTo(q("[data-reveal='value-right'] > *"), { x: 36, opacity: 0 }, { x: 0, opacity: 1, duration: v.L * 0.3, stagger: v.L * 0.07 }, at(v, 0.08));
      tl.fromTo(q("[data-reveal='value-tags'] > *"), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: v.L * 0.25, stagger: v.L * 0.05 }, at(v, 0.35));

      /* 3 · The timeline splits into three parallel requests, then becomes a frame-time graph. */
      const vc = mid(v.e, c.s);
      morph(S.split, v.e, vc, "power2.inOut");
      morph(S.waterfall, vc, c.s, "power2.inOut");
      tl.fromTo(q("[data-core-wf]"), { opacity: 0 }, { opacity: 1, duration: (c.s - vc) * 0.4 }, c.s - (c.s - vc) * 0.4);
      tl.fromTo(q("[data-topic]"), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: c.L * 0.12, stagger: c.L * 0.04 }, c.s - (c.s - vc) * 0.3);
      tl.to(q("[data-core-wf]"), { opacity: 0, duration: c.L * 0.1 }, at(c, 0.3));
      morph(S.graph, at(c, 0.3), at(c, 0.72), "power2.inOut");
      tl.fromTo(q("[data-core-graph-labels]"), { opacity: 0 }, { opacity: 1, duration: c.L * 0.12 }, at(c, 0.62));

      /* 4 · The strands collapse together and open into the case frame; the frame then slides into case 2. */
      const ck = mid(c.e, k.s);
      morph(S.collapse, c.e, ck, "power2.in");
      morph(S.frame1, ck, k.s, "power2.out");
      tl.fromTo(q("[data-case='1']"), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: (k.s - ck) * 0.5 }, k.s - (k.s - ck) * 0.45);
      tl.fromTo(q("[data-case='2']"), { opacity: 0, xPercent: 6 }, { opacity: 1, xPercent: 0, duration: k.L * 0.22 }, at(k, 0.55));
      // The cards overlap, and an invisible one would still take the other's clicks.
      tl.fromTo(q("[data-case='2']"), { pointerEvents: "none" }, { pointerEvents: "auto", duration: 0.001 }, at(k, 0.55));
      tl.fromTo(q("[data-case='1']"), { pointerEvents: "auto" }, { pointerEvents: "none", duration: 0.001 }, at(k, 0.5));
      tl.fromTo(q("[data-case-count='2']"), { opacity: 0 }, { opacity: 1, duration: k.L * 0.08 }, at(k, 0.5));
      tl.to(q("[data-case='1']"), { opacity: 0, xPercent: -6, duration: k.L * 0.2 }, at(k, 0.32));
      tl.fromTo(q("[data-case-count='1']"), { opacity: 1 }, { opacity: 0, duration: k.L * 0.08 }, at(k, 0.45));
      morph(S.frame2, at(k, 0.35), at(k, 0.75), "power2.inOut");

      /* 5 · The frame's four edges level out, then curl into a ring around each Lighthouse gauge. */
      const kl = mid(k.e, l.s);
      morph(S.dashes, k.e, kl, "power2.in");
      morph(S.gauges, kl, l.s, "power2.out");
      tl.fromTo(q("[data-lh-reveal]"), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: l.L * 0.18, stagger: l.L * 0.05 }, l.s - (l.s - kl) * 0.5);
      tl.fromTo(q("[data-gauge]"), { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: l.L * 0.22, stagger: l.L * 0.04 }, l.s - (l.s - kl) * 0.2);

      /* 6 · The four gauge rings unroll into the four edges of the pipeline graph. */
      morph(S.pipe, l.e, p.s, "power2.inOut");
      tl.fromTo(q("[data-pipe-reveal]"), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: p.L * 0.16, stagger: p.L * 0.05 }, p.s - (p.s - l.e) * 0.5);
      tl.fromTo(q("[data-pipe-node]"), { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: p.L * 0.14, stagger: p.L * 0.035 }, p.s - (p.s - l.e) * 0.25);

      /* 7 · The edges condense to a point, then bloom into rings around each button. */
      const kf = mid(p.e, f.s);
      morph(S.dot, p.e, kf, "power3.in");
      morph(S.rings, kf, f.s, "expo.out");
      morph(S.buttons, f.s, at(f, 0.6), "power2.inOut");
      tl.fromTo(q("[data-btn]"), { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: f.L * 0.3, stagger: f.L * 0.05 }, at(f, 0.25));
      tl.fromTo(q("[data-live]"), { opacity: 0 }, { opacity: 1, duration: f.L * 0.2 }, at(f, 0.45));

      // Make the timeline exactly as long as the page can scroll.
      maxScroll = Math.max(ScrollTrigger.maxScroll(window), f.e);
      tl.set({}, {}, maxScroll);

      /* Data packet: a white dash that travels along the thread as you
         scroll, so it only moves (and repaints) when the page does. One lap
         of the path per ~2/3 of a viewport scrolled. */
      const laps = Math.max(1, Math.round(maxScroll / (window.innerHeight * 0.66)));
      tl.fromTo(packet, { strokeDashoffset: 0 }, { strokeDashoffset: -1000 * laps, duration: maxScroll }, 0);

      master = tl;
      render();

      // Parse every morph right away (in its own task, to keep each task of the
      // setup short), so none has to initialise in the middle of a scroll.
      later(() => {
        if (master !== tl) return;
        tl.progress(1, true).progress(0, true);
        render();
      });
    };

    const snapTo = (value: number, self?: ScrollTrigger) => {
      const y = value * maxScroll;
      const rests = KEYS.flatMap((k) =>
        RESTS[k].map(([a, b]) => {
          const L = pins[k].end - pins[k].start;
          return [pins[k].start + L * a, pins[k].start + L * b];
        }),
      );
      const next = rests.findIndex(([, to]) => y <= to + 1);
      if (next < 0) return value;
      const from = rests[next][0];
      if (next === 0 || y >= from - 1) return value;
      const prevEnd = rests[next - 1][1];
      const t = (y - prevEnd) / (from - prevEnd);
      const forward = self?.direction === -1 ? t > 1 - SNAP_COMMIT : t > SNAP_COMMIT;
      return (forward ? from : prevEnd) / maxScroll;
    };

    // The section filling most of the screen, for the menu.
    const updateCurrent = () => {
      const y = window.scrollY + window.innerHeight / 2;
      setCurrentSection(KEYS.findLast((k) => pins[k].start <= y) ?? "hero");
    };

    let driver: gsap.core.Tween | null = null;

    // Switching a section to position:fixed when its pin engages counts as a
    // layout shift (CLS) in Chrome; a transform doesn't. Lenis drives the
    // scroll (and ScrollTrigger) from JS on wheel devices, so transform pins
    // stay in sync there. Touch scrolling is native and off the main thread,
    // where only fixed pins keep still.
    const PIN_TYPE: "fixed" | "transform" = reduce || ScrollTrigger.isTouch === 1 ? "fixed" : "transform";

    const init = () => {
      ctx.add(() => {
        for (const k of KEYS) {
          pins[k] = ScrollTrigger.create({
            trigger: section(k),
            start: "top top",
            end: () => `+=${PINS[k] * window.innerHeight}`,
            pin: true,
            pinSpacing: true,
            pinType: PIN_TYPE,
            // Reuse the server-rendered wrapper instead of letting ScrollTrigger
            // insert one: moving the section in the DOM would make Chrome count
            // its text as a fresh paint and push the LCP back.
            pinSpacer: one(`[data-spacer="${k}"]`),
          });
        }
      });

      // No frame may paint between creating the pins and the refresh below:
      // half-measured pins would flash sections into view (a layout shift).
      // Only the morph parse (in build) is split off into its own task.

      // The timeline is rebuilt on every ScrollTrigger refresh (resize, fonts),
      // after pins have been re-measured.
      ScrollTrigger.addEventListener("refresh", build);

      // The playhead is a separate tween so it survives timeline rebuilds.
      driver = gsap.to(playhead, {
        p: 1,
        ease: "none",
        onUpdate: render,
        scrollTrigger: {
          start: 0,
          end: "max",
          scrub: reduce ? true : SCRUB,
          onUpdate: updateCurrent,
          snap: reduce
            ? undefined
            : {
                snapTo,
                delay: 0.12,
                inertia: false,
                ease: "sine.inOut",
                duration: { min: 0.6, max: 1.8 },
                onStart: (self) => {
                  // Drop Lenis' leftover easing so the two don't fight over the scroll.
                  lenisRef.current?.stop();
                  lenisRef.current?.start();
                  // Pace the glide by distance: a short hop is quick, a full transition is unhurried.
                  const tween = self.getTween(true);
                  const dist = Number(tween?.data) / window.innerHeight;
                  tween?.duration(gsap.utils.clamp(0.6, 1.8, 0.5 + dist * 0.55));
                },
              },
        },
      });

      ScrollTrigger.refresh();
    };

    // Initialise once, after the web fonts have settled the layout, and off
    // the critical path: pinning every section and pre-parsing every morph is
    // the heaviest script on the page, and it isn't needed before the first scroll.
    let cancelled = false;
    let idleId = 0;
    const hasIdle = typeof window.requestIdleCallback === "function";
    const idle = (cb: () => void) =>
      hasIdle ? window.requestIdleCallback(cb, { timeout: 1500 }) : window.setTimeout(cb, 200);
    const cancelIdle = () => (hasIdle ? window.cancelIdleCallback(idleId) : window.clearTimeout(idleId));

    // If the visitor starts scrolling before the browser goes idle, set up now.
    const INTENT = ["wheel", "touchstart", "keydown", "scroll"] as const;
    let started = false;
    const start = () => {
      if (started || cancelled) return;
      started = true;
      cancelIdle();
      INTENT.forEach((t) => window.removeEventListener(t, start));
      init();
    };
    INTENT.forEach((t) => window.addEventListener(t, start, { passive: true, once: true }));

    /* ---------------- Jumping to a section (menu, #hash, keyboard focus) ---------------- */
    const landing = (k: Key) => pins[k].start + (pins[k].end - pins[k].start) * LAND[k];
    const goTo = (k: Key, instant = false) => {
      start();
      const y = landing(k);
      const lenis = lenisRef.current;
      if (!lenis) return window.scrollTo(0, y);
      // The pins may have just made the page longer; Lenis only re-measures after a delay.
      lenis.resize();
      const screens = Math.abs(y - window.scrollY) / window.innerHeight;
      lenis.scrollTo(y, instant ? { immediate: true, force: true } : { duration: gsap.utils.clamp(0.8, 2.4, screens * 0.35), force: true });
    };
    registerGo(goTo);

    /* ---------------- Hands-free tour (components/tour) ---------------- */
    const stops = KEYS.flatMap((key) => RESTS[key].map((range, step) => ({ key, step, range })));
    const px = ({ key, range }: (typeof stops)[number]) => range.map((t) => pins[key].start + (pins[key].end - pins[key].start) * t);
    const stopIndex = () =>
      started
        ? stops.findIndex((s) => {
            const [a, b] = px(s);
            return window.scrollY >= a - 2 && window.scrollY <= b + 2;
          })
        : -1;
    registerTour({
      stop: () => {
        const i = stopIndex();
        return i < 0 ? null : { key: stops[i].key, step: stops[i].step, next: stops[i + 1]?.key ?? null };
      },
      advance: () => {
        const next = stops[stopIndex() + 1];
        if (!next) return;
        const [a, b] = px(next);
        // Slower than a visitor's own scroll: nobody asked for this one.
        lenisRef.current?.scrollTo((a + b) / 2, { duration: 3.2, easing: gsap.parseEase("sine.inOut") });
      },
    });

    // Content outside the current rest is faded out, so a control that gets
    // keyboard focus there would be invisible: bring its section to rest.
    const onFocusIn = (e: FocusEvent) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !el.matches(":focus-visible")) return;
      const k = el.closest<HTMLElement>("[data-section]")?.dataset.section;
      if (!k || !isSection(k)) return;
      // Next frame: after the browser's own scroll-into-view.
      requestAnimationFrame(() => {
        if (cancelled) return;
        start();
        // The last rest shows the whole section, except in Cases: its only control is in case 1, the first rest.
        const rest = RESTS[k][k === "cases" ? 0 : RESTS[k].length - 1];
        const t = (window.scrollY - pins[k].start) / (pins[k].end - pins[k].start);
        if (t < rest[0] || t > rest[1]) goTo(k);
      });
    };
    root.addEventListener("focusin", onFocusIn);

    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    fontsReady.then(() => {
      if (cancelled) return;
      const hash = window.location.hash.slice(1);
      // After the browser's own jump to the #hash, which ignores the pins.
      if (hash !== "hero" && isSection(hash)) {
        requestAnimationFrame(() => {
          if (cancelled) return;
          goTo(hash, true);
          // Show the page (see RootShell) only after a frame in its final place.
          requestAnimationFrame(() => requestAnimationFrame(() => delete document.documentElement.dataset.jump));
        });
      } else if (!started) idleId = idle(start);
    });

    return () => {
      cancelled = true;
      cancelIdle();
      registerGo(null);
      registerTour(null);
      root.removeEventListener("focusin", onFocusIn);
      timers.forEach((id) => window.clearTimeout(id));
      INTENT.forEach((t) => window.removeEventListener(t, start));
      ScrollTrigger.removeEventListener("refresh", build);
      driver?.scrollTrigger?.kill();
      driver?.kill();
      master?.kill();
      ctx.revert();
      gsap.ticker.remove(pulseTick);
    };
  }, []);

  return (
    <div ref={rootRef} className="relative">
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus({ preventScroll: true });
        }}
        className="sr-only z-50 bg-signal px-4 py-3 font-mono text-sm text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        {ui.skip}
      </a>
      <Thread svgRef={svgRef} pathRef={pathRef} pulseRef={pulseRef} packetRef={packetRef} />

      <Header />

      {/* Each wrapper becomes that section's pin spacer (see init). */}
      <main id="main" tabIndex={-1} className="focus:outline-none">
        <div id="hero" data-spacer="hero">
          <Hero />
        </div>
        <div id="value" data-spacer="value">
          <Value />
        </div>
        <div id="core" data-spacer="core">
          <Core />
        </div>
        <div id="cases" data-spacer="cases">
          <Cases />
        </div>
        <div id="lighthouse" data-spacer="lighthouse">
          <Lighthouse />
        </div>
        <div id="pipeline" data-spacer="pipeline">
          <Pipeline />
        </div>
        <div id="contact" data-spacer="contact">
          <Contact />
        </div>
      </main>

      <Extras />
    </div>
  );
}
