import { useEffect, useRef } from "react";
import pixelSvg from "../assets/pixel.svg";
import { GLITCH_COLORS, PIXEL_COLOR, WING_COLORS } from "../grid/colors";
import { CELL_PITCH, COLS, CROSS_HEIGHT, CROSS_WIDTH, ROWS } from "../grid/constants";
import { isCellOn } from "../grid/masks";

const POP = ["#D9D9D9", "#F1C9DA", "#000000", "#A3B8C8", PIXEL_COLOR];

/** the mark slowly drifts through the brand palette: hot pink → baby pink → dusk → butter → deep dusk → mauve → … */
const DRIFT = [...WING_COLORS];
const DRIFT_SECONDS = 3.5; // per colour
const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const DRIFT_RGB = DRIFT.map(hexRgb);
function driftColour(t: number) {
  const pos = (t / DRIFT_SECONDS) % DRIFT.length;
  const i = Math.floor(pos);
  const k = pos - i;
  const e = k * k * (3 - 2 * k); // ease between colours
  const a = DRIFT_RGB[i]!;
  const b = DRIFT_RGB[(i + 1) % DRIFT.length]!;
  // rounded to steps of 6 so the tinted sprite cache stays small
  const ch = (n: number) => Math.round((a[n]! + (b[n]! - a[n]!) * e) / 6) * 6;
  return `rgb(${Math.min(255, ch(0))},${Math.min(255, ch(1))},${Math.min(255, ch(2))})`;
}

/**
 * The MABLE cross-stitch mark for phones, on one small canvas: stitches pop in, then 2–3 at a time
 * glitch through the palette, like the splash. No hover, no DOM grid, so it's light on any phone.
 */
export function MobileMark({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // crop to the lit stitches of the "mable" mask
    const cells: { c: number; r: number; delay: number; glitchEnd: number; colour: string }[] = [];
    for (let r = 0; r < ROWS; r += 1)
      for (let c = 0; c < COLS; c += 1)
        if (isCellOn("mable", c, r)) cells.push({ c, r, delay: Math.random() * 0.9, glitchEnd: 0, colour: PIXEL_COLOR });
    const c0 = Math.min(...cells.map((x) => x.c));
    const r0 = Math.min(...cells.map((x) => x.r));
    const cols = Math.max(...cells.map((x) => x.c)) - c0 + 1;
    const rows = Math.max(...cells.map((x) => x.r)) - r0 + 1;
    canvas.style.aspectRatio = `${cols * CELL_PITCH} / ${rows * CELL_PITCH - 1}`;

    const sprites = new Map<string, HTMLCanvasElement>();
    let img: HTMLImageElement | null = null;
    let unit = 1;
    let dpr = 1;
    let fitW = 0;
    const fit = () => {
      const w = canvas.clientWidth;
      if (!w || w === fitW) return;
      fitW = w;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      unit = w / (cols * CELL_PITCH);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round((rows * CELL_PITCH - 1) * unit * dpr);
      sprites.clear();
    };
    const sprite = (colour: string) => {
      let s = sprites.get(colour);
      if (s || !img) return s ?? null;
      if (sprites.size > 48) sprites.clear();
      s = document.createElement("canvas");
      s.width = Math.max(1, Math.round(CROSS_WIDTH * unit * dpr));
      s.height = Math.max(1, Math.round(CROSS_HEIGHT * unit * dpr));
      const sx = s.getContext("2d")!;
      sx.drawImage(img, 0, 0, s.width, s.height);
      sx.globalCompositeOperation = "source-in";
      sx.fillStyle = colour;
      sx.fillRect(0, 0, s.width, s.height);
      sprites.set(colour, s);
      return s;
    };

    const start = performance.now();
    let raf = 0;
    let nextGlitch = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      fit(); // resize right before drawing, so the canvas never shows blank
      const t = (now - start) / 1000;
      if (!calm && t > 1.2 && now > nextGlitch) {
        nextGlitch = now + 120 + Math.random() * 220;
        const live = cells.filter((x) => x.glitchEnd > now).length;
        for (let i = live; i < (Math.random() < 0.5 ? 2 : 3); i += 1) {
          const cell = cells[Math.floor(Math.random() * cells.length)]!;
          cell.glitchEnd = now + 90 + Math.random() * 190;
          cell.colour = GLITCH_COLORS[Math.floor(Math.random() * GLITCH_COLORS.length)]!;
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const base = calm ? DRIFT[0]! : driftColour(t);
      for (const cell of cells) {
        let colour = base;
        if (!calm) {
          const p = (t - 0.15 - cell.delay) / 0.3; // stepped pop-in through the palette
          if (p < 0) continue;
          if (p < 1) {
            const step = POP[Math.min(POP.length - 1, Math.floor(p * POP.length))]!;
            colour = step === PIXEL_COLOR ? base : step;
          }
          if (cell.glitchEnd > now) colour = cell.colour;
        }
        if (colour === "#000000") continue;
        const s = sprite(colour);
        if (!s) continue;
        ctx.drawImage(s, (cell.c - c0) * CELL_PITCH * unit, (cell.r - r0) * CELL_PITCH * unit, CROSS_WIDTH * unit, CROSS_HEIGHT * unit);
      }
    };

    const image = new Image();
    image.onload = () => {
      img = image;
      raf = requestAnimationFrame(draw);
    };
    image.src = pixelSvg;
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className={className} role="img" aria-label="Mable" />;
}
