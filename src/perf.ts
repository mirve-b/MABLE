import { useSyncExternalStore } from "react";
import pixelSvg from "./assets/pixel.svg";

export function isCoarsePointer() {
  return window.matchMedia("(pointer: coarse)").matches;
}

export function pixelRatio(cap = 1.35) {
  const dpr = window.devicePixelRatio || 1;
  return Math.min(dpr, isCoarsePointer() ? 1 : cap);
}

/* ---------- lite mode ---------- */
/*
 * On slow machines <html> gets `is-lite`. It is the same site, minus five moving effects: the intro MABLE
 * burst, the cursor wand trail, the sparkle flood from the intro down to the paper, the pixel flow behind
 * the girls, and the scroll-written "SO," + stars (in lite they are simply there, still twinkling).
 *
 * It turns on when:
 *  - the machine is tiny (≤ 2 cores or ≤ 2 GB memory), or
 *  - a ~10ms speed test at load (before anything animates) runs about 7× slower than an M1 laptop or worse
 *    (M1: ~2.5ms, 4×: ~10ms, 6×: ~15ms, cutoff 17ms), or
 *  - frames still run slow afterwards: from 2.5s in, three 1-second windows in a row where most frames
 *    take longer than ~35fps, while the tab is visible.
 * Every page load decides afresh, so one slow moment (a busy tab, a throttling test) never leaves the
 * real site stuck in lite. The console says why lite turned on.
 * For testing: `?lite=1` forces it on for this tab (until `?lite=0`), `?lite=0` forces it off.
 */

const LITE_KEY = "mable-lite";
const listeners = new Set<() => void>();

export const perf = { lite: false };

export function isLite() {
  return perf.lite;
}

export function subscribeLite(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** React components re-render (and their sparkle effects clean up) the moment lite mode switches on. */
export function useLite() {
  return useSyncExternalStore(subscribeLite, isLite);
}

function goLite(reason: string) {
  if (perf.lite) return;
  perf.lite = true;
  document.documentElement.classList.add("is-lite");
  console.info(`[mable] lite mode on: ${reason}`);
  listeners.forEach((fn) => fn());
}

/**
 * A tiny, fixed piece of work (maths over a typed array, then building and sorting some objects),
 * timed three times; the median is compared to a recent laptop (~2.5ms). The full site still runs smoothly
 * at 6× slower (~15ms), so only past ~17ms (about 7× slower) does it start in lite straight away.
 */
const SLOW_BENCH_MS = 17;
function slowAtStart() {
  const run = () => {
    const t0 = performance.now();
    const a = new Float64Array(4096);
    let x = 0;
    for (let k = 0; k < 60; k += 1) {
      for (let i = 0; i < 4096; i += 1) {
        a[i] = Math.sin(i * 0.37 + k) * a[(i * 7) & 4095]! + i;
        x += a[i]!;
      }
    }
    const list = Array.from({ length: 4000 }, (_, i) => ({ i, s: `x${i}` }));
    list.sort((m, n) => n.i - m.i);
    // keep the result alive so the work can't be optimised away
    if (x === -1 && list.length === -1) console.log(x);
    return performance.now() - t0;
  };
  const times = [run(), run(), run()].sort((p, q) => p - q);
  return (times[1] ?? 0) > SLOW_BENCH_MS;
}

export function watchPerformance() {
  const forced = new URLSearchParams(window.location.search).get("lite");
  if (forced === "0") {
    // also forget a lite mode remembered earlier in this tab, so plain URLs are full again
    try {
      sessionStorage.removeItem(LITE_KEY);
    } catch {
      // ignore
    }
    return () => undefined;
  }
  let pinned = forced === "1";
  try {
    if (pinned) sessionStorage.setItem(LITE_KEY, "1");
    else pinned = sessionStorage.getItem(LITE_KEY) === "1";
  } catch {
    // private mode: ?lite=1 just won't carry over to the next page
  }
  if (pinned) {
    goLite("forced with ?lite=1 (open ?lite=0 to undo)");
    return () => undefined;
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2) {
    goLite("very small machine (2 cores or 2 GB)");
    return () => undefined;
  }
  if (slowAtStart()) {
    goLite("speed test at load was about 7× slower than an M1 or worse");
    return () => undefined;
  }

  const startAt = performance.now() + 2500;
  let last = performance.now();
  let slow = 0;
  let total = 0;
  let badWindows = 0;
  let raf = 0;
  const tick = (now: number) => {
    const dt = now - last;
    last = now;
    if (now > startAt && !document.hidden && dt < 500) {
      total += dt;
      if (dt > 28) slow += dt;
      if (total > 1000) {
        badWindows = slow / total > 0.55 ? badWindows + 1 : 0;
        if (badWindows >= 3) goLite("frames kept dropping below ~35fps for 3 seconds");
        total = 0;
        slow = 0;
      }
    }
    if (!perf.lite) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

/** Hover effects on the stitched mark (heat, zaps, bursts): a real mouse on a desktop. */
const fineMouse = window.matchMedia("(hover: hover) and (pointer: fine)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
export function hoverFxAllowed() {
  return fineMouse.matches && !reducedMotion.matches;
}

/* ---------- the stitch mask ---------- */
/*
 * Every stitch on the site (logo cells, sparkles, icons) is masked by pixel.svg. Browsers re-rasterise an
 * SVG mask on every repaint, which adds up with hundreds of stitches. We draw the SVG into a PNG once and
 * point --pixel-mask at it; the CSS falls back to the SVG until (or if) that fails.
 */
export function rasterizePixelMask() {
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 184;
    canvas.height = 164;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    try {
      document.documentElement.style.setProperty("--pixel-mask", `url("${canvas.toDataURL("image/png")}")`);
    } catch {
      // keep the SVG mask
    }
  };
  img.src = pixelSvg;
}
