import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "../gsap";
import { exitLetters, PINK, riseLetters } from "../letters";
import { isCoarsePointer } from "../perf";
import { attachTextSparkles } from "../textSparkles";
import "../hero.css";
import { TornEdge } from "./Satin";

const LINES = ["The internet is too interesting", "to be this boring."];
const PHONE_LINES = ["The internet is", "too interesting", "to be this boring."];
const SUB = "Maximal brands & apps, designed by artists and engineered to work.";

function HeroLine({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span className={`hero-line-row ${className}`}>
      {Array.from(text).map((char, i) =>
        char === " " ? (
          <span className="hero-space" key={`g-${i}`} />
        ) : (
          <span className="hero-letter" key={`${char}-${i}`}>
            {char}
          </span>
        ),
      )}
    </span>
  );
}

/** One statement, one sub line. Letters rise as the intro scrolls away — no scroll lock. */
export function Hero() {
  const root = useRef<HTMLElement>(null);
  const [sky, setSky] = useState<Element | null>(null);

  useLayoutEffect(() => {
    setSky(document.querySelector(".page-field-sky"));
  }, []);

  useLayoutEffect(() => {
    const hero = root.current;
    if (!hero) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = isCoarsePointer();
    const ctx = gsap.context(() => {
      const pack = gsap.utils.toArray<HTMLElement>(".hero-letter", hero);
      const sub = hero.querySelector(".hero-sub");
      const cue = hero.querySelector(".hero-cue");
      const passed = hero.getBoundingClientRect().top <= 2;

      if (reduce || passed) {
        gsap.set(pack, { yPercent: 0, color: PINK });
        gsap.set([sub, cue], { autoAlpha: 1, y: 0, scale: 1 });
        return;
      }

      gsap.set(pack, { yPercent: 118, color: PINK });
      gsap.set([sub, cue], { autoAlpha: 0, y: 14 });
      const cover = gsap.timeline({
        scrollTrigger: {
          trigger: hero,
          start: "top bottom",
          end: "top 12%",
          scrub: 0.4,
        },
      });
      riseLetters(pack, 0.16, cover, coarse);
      cover.to(sub, { autoAlpha: 1, y: 0, duration: 0.3, ease: "none" }, ">-0.1");
      cover.to(cue, { autoAlpha: 1, y: 0, duration: 0.2, ease: "none" }, ">");

    }, hero);
    return () => ctx.revert();
  }, []);

  // Scrolling past: the two lines slide apart and the letters glitch out upward, one by one.
  useLayoutEffect(() => {
    const hero = root.current;
    if (!hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const coarse = isCoarsePointer();
    const ctx = gsap.context(() => {
      const rows = gsap.utils.toArray<HTMLElement>(".hero-line-row", hero);
      const letters = gsap.utils.toArray<HTMLElement>(".hero-letter", hero);
      const out = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: hero, start: "top top", end: "bottom 25%", scrub: 0.5 },
      });
      rows.forEach((row, i) => {
        out.to(row, { x: () => (i % 2 ? 1 : -1) * window.innerWidth * 0.12, skewX: i % 2 ? 8 : -8, duration: 1 }, 0);
      });
      exitLetters(letters, 0.15, out, coarse, { move: 0.5, stagger: 0.012 });
      // the subtext holds a little longer, then lifts and fades out just before the last letters go
      out.to(".hero-sub", { y: -24, autoAlpha: 0, duration: 0.35, ease: "power1.in" }, 0.68);
      out.to(".hero-cue", { autoAlpha: 0, y: 20, duration: 0.3 }, 0);
    }, hero);
    return () => ctx.revert();
  }, []);

  useLayoutEffect(() => {
    const hero = root.current;
    const field = hero?.querySelector(".hero-text-sparkles");
    if (!hero || !(field instanceof HTMLElement)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return attachTextSparkles({
      field,
      anchor: () => hero.querySelector(".hero-mark"),
      live: () => {
        const box = hero.getBoundingClientRect();
        return box.top < window.innerHeight * 0.5 && box.bottom > window.innerHeight * 0.5;
      },
    });
  }, []);

  return (
    <div className="hero-track">
      {sky &&
        createPortal(
          <TornEdge className="hero-bow-edge" />,
          sky,
        )}
      <header className="hero" id="top" ref={root}>
        <div className="hero-wash" aria-hidden="true" />
        <div className="hero-bloom" aria-hidden="true" />
        <div className="fx-slot" aria-hidden="true">
        </div>
        <div className="hero-text-sparkles" aria-hidden="true" />
        <div className="hero-mark">
          <h1 className="hero-beat">
            <span className="hero-line">
              {LINES.map((line) => (
                <HeroLine key={line} text={line} className="is-desk" />
              ))}
              {PHONE_LINES.map((line) => (
                <HeroLine key={`p-${line}`} text={line} className="is-phone" />
              ))}
            </span>
            <span className="hero-sub">{SUB}</span>
          </h1>
        </div>
        <a className="hero-cue" href="#made-by-artists" aria-label="Keep scrolling">
          <span>keep scrolling</span>
          <i aria-hidden="true" />
        </a>
      </header>
    </div>
  );
}
