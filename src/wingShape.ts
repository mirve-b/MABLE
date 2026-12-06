/**
 * Spread angel wing geometry, in viewBox units (+y down), drawn as the right wing; the left is mirrored.
 *
 * Like a wing held open: the arm runs from the base (by the body, low) up and out to the wrist, and a fan
 * of flight feathers grows off it. Feathers by the base are short and angle down and out; toward the wrist
 * they lengthen and swing up, so the longest primaries point up and outward and the trailing edge
 * scallops down from the wing tip back to the base. Two rows of coverts layer over the roots.
 */

type Pt = { x: number; y: number };

export const WING_VIEW = { x: -460, y: -430, w: 920, h: 860 };

// the base sits low by the body; the arm climbs steeply up and out to the wing tip at the top corner
export const BASE: Pt = { x: 10, y: 120 };
const ARM_CTRL: Pt = { x: 40, y: -170 };
const WRIST: Pt = { x: 250, y: -330 };
const FEATHERS = 26;

const quad = (a: Pt, c: Pt, b: Pt, t: number): Pt => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
});
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Feather = { root: Pt; angle: number; length: number; width: number };

/** The main fan: t = 0 at the base, 1 at the wing tip. Feathers hang down and out off the top edge. */
function flight(i: number): Feather {
  const t = i / (FEATHERS - 1);
  const root = quad(BASE, ARM_CTRL, WRIST, t);
  // angle in degrees (0 = straight out, positive = down): straight down by the body, out and up at the tip
  const angle = lerp(88, -58, Math.pow(t, 1.3));
  // longest through the middle of the wing; tiers step the outer edge like layered rows of feathers
  const tier = (t * 4) % 1;
  const length = (130 + 150 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.08))) * (0.8 + 0.28 * tier);
  return { root, angle, length, width: lerp(20, 26, Math.sin(Math.PI * t)) };
}

/** A feather: tapered at the quill, full through the vane, rounded at the tip. */
function feather(ctx: CanvasRenderingContext2D, f: Feather) {
  const a = (f.angle * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const px = -uy;
  const py = ux;
  const w = f.width;
  const at = (k: number, side: number) => ({
    x: f.root.x + ux * f.length * k + px * w * side,
    y: f.root.y + uy * f.length * k + py * w * side,
  });
  const tip = at(1, 0);
  const r1 = at(0.3, 0.9);
  const r2 = at(0.85, 1);
  const l2 = at(0.85, -0.7);
  const l1 = at(0.3, -0.75);
  const sideR = at(0.97, 0.55);
  const sideL = at(0.97, -0.45);
  ctx.moveTo(f.root.x, f.root.y);
  ctx.bezierCurveTo(r1.x, r1.y, r2.x, r2.y, sideR.x, sideR.y);
  ctx.quadraticCurveTo(tip.x + ux * w * 0.35 + px * w * 0.2, tip.y + uy * w * 0.35 + py * w * 0.2, tip.x, tip.y);
  ctx.quadraticCurveTo(tip.x + ux * w * 0.2 - px * w * 0.3, tip.y + uy * w * 0.2 - py * w * 0.3, sideL.x, sideL.y);
  ctx.bezierCurveTo(l2.x, l2.y, l1.x, l1.y, f.root.x, f.root.y);
  ctx.closePath();
}

/** Coverts: shorter feathers laid over the roots, same direction as the flight feather beneath. */
function covert(i: number, row: number): Feather {
  const f = flight(i);
  const scale = row === 0 ? 0.5 : 0.27;
  return { root: f.root, angle: f.angle + (row === 0 ? 4 : 8), length: f.length * scale, width: f.width * (row === 0 ? 1.15 : 1.3) };
}

/** The arm: a band along the leading edge so the roots read as one solid wing. */
function arm(ctx: CanvasRenderingContext2D) {
  // the leading edge is the arm itself; the band only fills outward, under the feather roots
  ctx.moveTo(BASE.x, BASE.y);
  ctx.quadraticCurveTo(ARM_CTRL.x, ARM_CTRL.y, WRIST.x, WRIST.y);
  ctx.lineTo(WRIST.x + 46, WRIST.y + 22);
  ctx.quadraticCurveTo(ARM_CTRL.x + 56, ARM_CTRL.y + 40, BASE.x + 40, BASE.y + 6);
  ctx.closePath();
}

/** Fill the whole silhouette of one (right) wing. */
export function fillWing(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  arm(ctx);
  for (let i = 0; i < FEATHERS; i += 1) feather(ctx, flight(i));
  ctx.fill("nonzero");
}

/** Stroke the feather structure of one (right) wing: flight feathers, then the covert rows over them. */
export function strokeFeathers(ctx: CanvasRenderingContext2D) {
  for (let i = 0; i < FEATHERS; i += 1) {
    ctx.beginPath();
    feather(ctx, flight(i));
    ctx.stroke();
  }
  for (const row of [0, 1]) {
    for (let i = row; i < FEATHERS; i += 2) {
      ctx.beginPath();
      feather(ctx, covert(i, row));
      ctx.stroke();
    }
  }
}

/** Run a drawing for both wings: the right as drawn, the left mirrored, with a small gap for the body. */
export function bothWings(ctx: CanvasRenderingContext2D, draw: (ctx: CanvasRenderingContext2D) => void) {
  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(10, 0);
    draw(ctx);
    ctx.restore();
  }
}

