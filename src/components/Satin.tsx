import { useEffect, useRef, type CSSProperties } from "react";
import bowSingle from "../assets/deco/bow-single.webp";
import tornPaper from "../assets/deco/torn-paper.webp";
import "../satin.css";
import { BASE as WING_BASE, bothWings, fillWing, strokeFeathers, WING_VIEW } from "../wingShape";

/**
 * Editorial pieces: the satin bow sticker, the torn-paper edge under the hero, and the pixel wings
 * behind the About titles (one canvas, drawn at ~15fps and only while on screen).
 */

/* ---------- one bow: the photographed ivory satin bow ---------- */

export function Bow({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <img
      className={`satin-bow ${className ?? ""}`}
      style={style}
      src={bowSingle}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
    />
  );
}

/* ---------- torn edge: white torn paper peeking out from behind the black page ---------- */

export function TornEdge({ className }: { className?: string }) {
  const paper = { "--paper": `url("${tornPaper}")` } as CSSProperties;
  return (
    <div className={`torn-edge ${className ?? ""}`} aria-hidden="true">
      <span className="satin-paper" style={paper} />
      <span className="satin-ink" />
    </div>
  );
}

/* ---------- pixel wings: the same angel silhouette, built from the site's glitter squares ---------- */

const PIXEL_TONES = [
  { c: "#f7c4d8", w: 36 },
  { c: "#f1c9da", w: 26 },
  { c: "#ffffff", w: 18 },
  { c: "#e0679a", w: 12 },
  { c: "#a3b8c8", w: 8 },
];
const TONE_BAG = PIXEL_TONES.flatMap((t) => Array<string>(t.w).fill(t.c));
const VIEW = WING_VIEW;

type Px = { x: number; y: number; c: string; a: number; seed: number };

export function PixelWings({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pixels: Px[] = [];
    let cell = 7;
    let dpr = 1;
    let raf = 0;
    let visible = false;
    let last = 0;

    const layout = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      cell = Math.max(5, Math.round(w / 120));

      // two masks at grid resolution: the solid silhouette, and the feather structure (flight feathers + coverts)
      const cols = Math.ceil(w / cell);
      const rows = Math.ceil(h / cell);
      const grid = (paint: (m: CanvasRenderingContext2D) => void) => {
        const mask = document.createElement("canvas");
        mask.width = cols;
        mask.height = rows;
        const m = mask.getContext("2d")!;
        m.scale(cols / VIEW.w, rows / VIEW.h);
        m.translate(-VIEW.x, -VIEW.y);
        paint(m);
        return m.getImageData(0, 0, cols, rows).data;
      };
      const unit = VIEW.w / cols;
      const solid = grid((m) => {
        m.fillStyle = "#fff";
        bothWings(m, fillWing);
      });
      const lines = grid((m) => {
        m.strokeStyle = "#fff";
        m.lineWidth = unit * 0.8;
        m.lineCap = "round";
        bothWings(m, strokeFeathers);
      });
      const on = (data: Uint8ClampedArray, c: number, r: number) =>
        c >= 0 && r >= 0 && c < cols && r < rows && data[(r * cols + c) * 4 + 3]! > 100;

      // where a grid cell sits in wing (viewBox) space, and how close it is to the glowing core at the base
      const vx = (c: number) => VIEW.x + (c + 0.5) * unit;
      const vy = (r: number) => VIEW.y + (r + 0.5) * (VIEW.h / rows);
      const coreness = (c: number, r: number) => {
        const d = Math.hypot(vx(c) / 1.15, vy(r) - (WING_BASE.y + 90));
        return Math.max(0, 1 - d / 400);
      };
      const tone = (glow: number) =>
        Math.random() < glow * 0.55 ? "#ffffff" : TONE_BAG[Math.floor(Math.random() * TONE_BAG.length)]!;

      pixels = [];
      const lowest = new Map<number, number>(); // per column: the lowest wing cell, where a drip can start
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (!on(solid, c, r)) continue;
          lowest.set(c, r);
          const rim = !on(solid, c - 1, r) || !on(solid, c + 1, r) || !on(solid, c, r - 1) || !on(solid, c, r + 1);
          const quill = on(lines, c, r);
          const glow = coreness(c, r);
          // the contour is traced, the feathers dotted, and the inside fills in toward a bright core at the base
          const keep = rim ? 0.9 : quill ? 0.3 + glow * 0.4 : 0.03 + glow * glow * 0.75;
          if (Math.random() > keep) continue;
          pixels.push({
            x: c * cell,
            y: r * cell,
            c: tone(glow),
            a: Math.min(1, (rim ? 0.8 : quill ? 0.5 : 0.3) + glow * 0.45 + Math.random() * 0.2),
            seed: Math.random() * 1000,
          });
        }
      }

      // glitter drips: thin streams falling from the base of each wing, fading as they go
      for (const [c, r] of lowest) {
        const x = Math.abs(vx(c));
        if (x > 200 || Math.random() > 0.55) continue;
        const reach = (0.25 + Math.random() * 0.75) * (1 - x / 240) * (rows * 0.24);
        const seed = Math.random() * 1000; // one seed per stream, so the shimmer runs down it
        for (let k = 1; k < reach; k += 1) {
          if (r + k >= rows || Math.random() > 0.8) continue;
          const fade = 1 - k / reach;
          pixels.push({
            x: c * cell,
            y: (r + k) * cell,
            c: tone(fade * 0.6),
            a: 0.25 + fade * 0.65,
            seed,
          });
        }
      }
    };

    const draw = (time: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const t = time / 1000;
      const size = Math.max(2, cell - 1);
      for (const p of pixels) {
        // a slow shimmer runs down the feathers; a few pixels catch the light at a time
        const wave = calm ? 0 : Math.sin(t * 1.6 + p.seed + p.y * 0.02) * 0.5 + 0.5;
        const glint = !calm && Math.sin(t * 2.3 + p.seed * 7) > 0.985;
        ctx.globalAlpha = glint ? 1 : p.a * (0.6 + wave * 0.4);
        ctx.fillStyle = glint ? "#ffffff" : p.c;
        ctx.fillRect(p.x, p.y, size, size);
      }
      ctx.globalAlpha = 1;
    };

    const tick = (time: number) => {
      raf = visible ? requestAnimationFrame(tick) : 0;
      if (time - last < 66) return; // ~15fps is plenty for a slow shimmer
      last = time;
      draw(time);
    };

    layout();
    draw(performance.now());
    const ro = new ResizeObserver(() => {
      layout();
      draw(performance.now());
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting && !calm;
      if (visible && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} className={`pixel-wings ${className ?? ""}`} aria-hidden="true" />;
}
