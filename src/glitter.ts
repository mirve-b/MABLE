import { GLOW_INNER, GLOW_STEP } from "./grid/constants";

const HOT = "#F7C4D8";
const BABY = "#F1C9DA";
const BRIGHT = "#E0679A";
const WHITE = "#FFFFFF";

// The cross stitch the logo is made of (pixel.svg, 92×82). Canvas glints use this instead of a
// four-point sparkle, so every sparkle on the site is a little stitch.
const STITCH = typeof Path2D === "undefined" ? null : new Path2D("M10.0198 19.1334L65.5842 73.8C68.3168 75.6222 71.0495 75.6222 74.6931 75.6222C80.1584 75.6222 84.7129 72.8889 84.7129 66.5111C84.7129 61.9556 83.802 56.4889 80.1584 52.8445L29.1485 1.82226C27.3267 0 25.505 0 23.6832 0C16.396 0 6.37624 0.911156 6.37624 10.9334C6.37624 13.6667 6.37624 16.4 10.0198 19.1334Z M20.0396 79.2667L41.901 59.2223L24.5941 41.9111L0.91089 62.8666C0 63.7778 0 67.4223 0 68.3334C0 75.6222 5.46535 82 12.7525 82C15.4851 82 17.3069 81.0889 20.0396 79.2667Z M70.1386 36.4445L89.2673 19.1334C91.0891 17.3112 92 14.5778 92 11.8445C92 5.4667 83.802 0.911149 77.4257 0.911149C74.6931 0.911149 71.0495 0.911162 69.2277 2.73336L51.0099 18.2223L70.1386 36.4445Z");

/** Fill one cross stitch centred on (x, y), r = half its width, in the current fillStyle. */
export function fillStitch(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  if (!STITCH) {
    ctx.fillRect(x - r * 0.5, y - r * 0.5, r, r);
    return;
  }
  const s = (r * 2) / 92;
  ctx.save();
  ctx.translate(x - 46 * s, y - 41 * s);
  ctx.scale(s, s);
  ctx.fill(STITCH);
  ctx.restore();
}

export function glitterHash(x: number, y: number, t: number) {
  let n = (x * 374761393 + y * 668265263 + t * 1274126177) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

type Options = {
  /** 0..1 chance a cell in this row is lit. */
  density: (row: number, rows: number) => number;
  time: number;
  /** How fast the twinkle travels sideways (0 = it just twinkles in place). */
  flow?: number;
  /** Cells per second the field pours downward. */
  fall?: number;
  maxGlints?: number;
};

/**
 * The one pink pixel glitter used across the site (hero glow + tapes), so every field matches:
 * crisp squares on the same device-pixel grid, the same pinks, the same twinkle and white glints.
 * Draws in raw canvas pixels; call it with an identity transform.
 */
export function paintGlitter(ctx: CanvasRenderingContext2D, w: number, h: number, opts: Options) {
  const step = GLOW_STEP;
  const inner = GLOW_INNER;
  const cols = Math.ceil(w / step);
  const rows = Math.ceil(h / step);
  const flow = opts.flow ?? 0;
  const time = opts.time;
  const glints: number[] = [];

  // Each column falls at its own speed, so the field pours down like a waterfall of pixels,
  // and on top of that a fast random churn flips cells on and off (the old flood's chaos).
  const fall = opts.fall ?? 9;
  const tick = Math.floor(time * 15);
  const shifts: number[] = [];
  for (let col = 0; col < cols; col += 1) {
    shifts.push(Math.floor(time * fall * (0.55 + 0.9 * glitterHash(col, 0, 77))));
  }

  for (let row = 0; row < rows; row += 1) {
    const density = opts.density(row, rows);
    if (density <= 0.004) continue;
    for (let col = 0; col < cols; col += 1) {
      const id = row - shifts[col]!;
      const n = glitterHash(col, id, 0);
      const churn = glitterHash(col, row, tick);
      const lit = n < density * 0.8 || churn < density * 0.4;
      if (!lit) continue;
      if (glitterHash(col, row, tick + 3) < 0.12) continue;
      const c = glitterHash(col, id, 2);
      const tw = 0.5 + 0.5 * Math.sin(time * (2 + glitterHash(col, id, 9) * 5) - col * flow + glitterHash(col, id, 5) * 6.283);
      ctx.globalAlpha = (0.3 + 0.7 * tw) * (0.62 + 0.38 * Math.min(1, density));
      ctx.fillStyle = c < 0.3 ? BABY : c > 0.94 ? "#A3B8C8" : c > 0.84 ? BRIGHT : c > 0.66 ? WHITE : HOT;
      ctx.fillRect(col * step, row * step, inner, inner);
      if (churn < 0.02 + density * 0.02) glints.push(col, row, c < 0.5 ? 1 : 0);
    }
  }

  const max = (opts.maxGlints ?? 60) * 3;
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 14;
  for (let i = 0; i < glints.length && i < max; i += 3) {
    const white = glints[i + 2] === 1;
    ctx.shadowColor = white ? "rgba(246, 223, 233, 0.95)" : "rgba(241, 201, 218, 0.95)";
    ctx.fillStyle = white ? WHITE : BABY;
    ctx.fillRect(glints[i]! * step, glints[i + 1]! * step, inner, inner);
  }
  ctx.shadowBlur = 0;
}
