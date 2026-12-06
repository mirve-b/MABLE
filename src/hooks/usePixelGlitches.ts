import { useEffect, type RefObject } from "react";
import { GLITCH_COLORS } from "../grid/colors";
import { isCoarsePointer } from "../perf";

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;

/**
 * The idle glitch on the stitched MABLE mark: 2–3 cells at a time flash a palette colour for a split
 * second. Done straight on the DOM (a class + a CSS variable on just those cells) so nothing re-renders,
 * and it pauses whenever the mark is off screen or the tab is hidden.
 */
export function usePixelGlitches(
  gridRef: RefObject<HTMLElement | null>,
  primary: number[],
  secondary: number[],
  enabled: boolean,
) {
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || !enabled || primary.length === 0) return;

    const cells = new Map<number, HTMLElement>();
    grid.querySelectorAll<HTMLElement>("[data-cell]").forEach((el) => cells.set(Number(el.dataset.cell), el));

    const coarse = isCoarsePointer();
    const active = new Set<number>();
    const timers = new Set<ReturnType<typeof setTimeout>>();
    let target = coarse ? 1 : 2;
    let visible = true;
    let cancelled = false;

    const later = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!cancelled) fn();
      }, ms);
      timers.add(id);
    };

    const pickFree = (pool: number[]) => {
      const free = pool.filter((id) => !active.has(id));
      return free.length ? pick(free) : null;
    };

    const stop = (cell: number) => {
      active.delete(cell);
      cells.get(cell)?.classList.remove("is-glitching");
    };

    const start = (cell: number) => {
      const el = cells.get(cell);
      if (!el || active.has(cell)) return;
      active.add(cell);
      el.style.setProperty("--glitch-color", pick(GLITCH_COLORS));
      el.classList.add("is-glitching");
      later(() => stop(cell), rand(coarse ? 140 : 90, coarse ? 360 : 280));
    };

    const tick = () => {
      if (!visible || document.hidden) {
        later(tick, 500);
        return;
      }
      if (Math.random() < 0.28) target = coarse ? 1 : Math.random() < 0.5 ? 2 : 3;
      while (active.size < target) {
        const cell = (Math.random() < 0.22 ? pickFree(secondary) : null) ?? pickFree(primary) ?? pickFree(secondary);
        if (cell == null) break;
        start(cell);
      }
      later(tick, rand(coarse ? 220 : 120, coarse ? 480 : 320));
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
    });
    io.observe(grid);
    later(tick, 80);

    return () => {
      cancelled = true;
      io.disconnect();
      timers.forEach(clearTimeout);
      active.forEach(stop);
    };
  }, [gridRef, primary, secondary, enabled]);
}
