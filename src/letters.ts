/**
 * Letter-by-letter rise and exit for the big headlines (hero lines, team title): each letter slides up
 * out of its line and flickers through the palette before settling on pink.
 */
import { WING_COLORS } from "./grid/colors";
import { gsap } from "./gsap";
import { isCoarsePointer } from "./perf";

export const PINK = "#F1C9DA";
const GLITCH = [...WING_COLORS];
const STAGGER = 0.012;
const MOVE = 0.38;

function paintLetter(letter: HTMLElement, p: number, seq: string[], coarse: boolean) {
  if (coarse || p >= 0.62) {
    letter.style.color = PINK;
    return;
  }
  const step = Math.min(seq.length - 1, Math.floor((p / 0.62) * seq.length));
  letter.style.color = seq[step] ?? PINK;
}

function letterSeq(index: number, coarse: boolean) {
  if (coarse) return [PINK];
  const shift = index % GLITCH.length;
  return [...GLITCH.slice(shift), ...GLITCH.slice(0, shift)];
}

type TimeLine = ReturnType<typeof gsap.timeline>;
type LetterPace = { move?: number; stagger?: number };

export function riseLetters(
  letters: HTMLElement[],
  at = 0,
  tl?: TimeLine,
  coarse = isCoarsePointer(),
  pace?: LetterPace,
) {
  const board = tl ?? gsap.timeline();
  const move = pace?.move ?? MOVE;
  const stagger = pace?.stagger ?? STAGGER;
  letters.forEach((letter, i) => {
    const seq = letterSeq(i, coarse);
    board.fromTo(
      letter,
      { yPercent: 118, color: seq[0] ?? PINK },
      {
        yPercent: 0,
        duration: move,
        ease: "power2.out",
        immediateRender: false,
        onUpdate() {
          paintLetter(letter, this.progress(), seq, coarse);
        },
        onComplete() {
          letter.style.color = PINK;
        },
      },
      at + i * stagger,
    );
  });
  return board;
}

export function exitLetters(
  letters: HTMLElement[],
  at = 0,
  tl?: TimeLine,
  coarse = isCoarsePointer(),
  pace?: LetterPace,
) {
  const board = tl ?? gsap.timeline();
  const move = pace?.move ?? MOVE;
  const stagger = pace?.stagger ?? STAGGER;
  letters.forEach((letter, i) => {
    const seq = letterSeq(i, coarse);
    board.to(
      letter,
      {
        yPercent: -118,
        duration: move,
        ease: "power2.in",
        immediateRender: false,
        onUpdate() {
          paintLetter(letter, this.progress(), seq, coarse);
        },
      },
      at + i * stagger,
    );
  });
  return board;
}
