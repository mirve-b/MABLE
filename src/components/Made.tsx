import { WING_COLORS } from "../grid/colors";
import { useLayoutEffect, useRef, useState } from "react";
import arrowMark from "../assets/deco/arrow.svg";
import mable from "../assets/deco/mable.svg";
import { gsap, ScrollTrigger } from "../gsap";
import { isCoarsePointer } from "../perf";
import { PROJECTS } from "../content";
import { glideTo, isJumping } from "../scroll";

const TITLE = "A Few Things We’ve Made.";
const TITLE_REST = "#f3ecee";
const NAME_REST = "#ffffff";
const NAME_PINK = "#e0679a";
const COPY_REST = "#8d8d8d";
const GLITCH = [...WING_COLORS];


function Letters({ text, className }: { text: string; className: string }) {
  return (
    <>
      {Array.from(text).map((char, index) =>
        char === " " ? (
          <span key={index} className="made-space" />
        ) : (
          <span key={index} className={className}>
            {char}
          </span>
        ),
      )}
    </>
  );
}

function mixHex(a: string, b: string, t: number) {
  const parse = (hex: string) => {
    const h = hex.replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const q = gsap.utils.clamp(0, 1, t);
  const from = parse(a);
  const to = parse(b);
  const rgb = from.map((channel, i) => Math.round(channel + ((to[i] ?? 0) - channel) * q));
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

export function MadeTape() {
  const tape = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const tapeEl = tape.current;
    if (!tapeEl) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      if (reduce) return;
      gsap.fromTo(
        tapeEl,
        { xPercent: -50 },
        { xPercent: 0, duration: 22, ease: "none", repeat: -1 },
      );
    }, tapeEl);
    return () => ctx.revert();
  }, []);

  return (
    <div className="made-tape" aria-hidden="true">
      <div className="made-tape-track" ref={tape}>
        {[0, 1].map((copy) => (
          <div className="made-tape-run" key={copy}>
            {Array.from({ length: 8 }, (_, index) => (
              <img key={`${copy}-${index}`} src={mable} alt="" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Made() {
  const made = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const fullRef = useRef(false);
  const coarse = isCoarsePointer();

  useLayoutEffect(() => {
    const madeEl = made.current;
    const listEl = list.current;
    if (!madeEl || !listEl) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const titleEl = madeEl.querySelector(".made-title") as HTMLElement | null;
    const titleLetters = gsap.utils.toArray<HTMLElement>(".made-title .made-letter", madeEl);
    const items = gsap.utils.toArray<HTMLElement>(".made-item", listEl);

    const tint = (host: HTMLElement, color: string) => {
      host.style.color = color;
      host.querySelectorAll<HTMLElement>(".made-glyph").forEach((glyph) => {
        glyph.style.color = color;
      });
    };

    const glitchIn = (
      tl: gsap.core.Timeline,
      el: HTMLElement,
      restColor: string,
      at: number,
      duration = 0.36,
    ) => {
      const shift = Math.abs(Math.round(at * 40)) % GLITCH.length;
      const seq = coarse ? [restColor] : [...GLITCH.slice(shift), ...GLITCH.slice(0, shift)];
      tl.fromTo(
        el,
        { yPercent: 118 },
        {
          yPercent: 0,
          duration,
          immediateRender: false,
          onUpdate() {
            const p = this.progress();
            if (coarse || p >= 0.78) {
              el.style.color = restColor;
              return;
            }
            const step = Math.min(seq.length - 1, Math.floor((p / 0.78) * seq.length));
            el.style.color = seq[step] ?? restColor;
          },
          onComplete() {
            el.style.color = restColor;
          },
        },
        at,
      );
    };

    const ctx = gsap.context(() => {
      const nameGlyphs = gsap.utils.toArray<HTMLElement>(".made-glyph", listEl);
      const copyGlyphs = gsap.utils.toArray<HTMLElement>(".made-copy-letter", listEl);
      const arrows = gsap.utils.toArray<HTMLElement>(".made-ext", listEl);

      if (reduce) {
        fullRef.current = true;
        madeEl.classList.add("is-full");
        gsap.set([titleLetters, nameGlyphs, copyGlyphs, arrows], { yPercent: 0, autoAlpha: 1 });
        gsap.set(titleLetters, { color: TITLE_REST });
        gsap.set(nameGlyphs, { color: NAME_REST });
        gsap.set(copyGlyphs, { color: COPY_REST });
        return;
      }

      gsap.set(titleLetters, { yPercent: 118, color: TITLE_REST });
      gsap.set(nameGlyphs, { yPercent: 118, color: NAME_REST });
      gsap.set(copyGlyphs, { yPercent: 118, color: COPY_REST, autoAlpha: 1 });
      gsap.set(arrows, { yPercent: 118, autoAlpha: 1, filter: "none" });

      // The project rows glitch in one after another when the list arrives; scrolling back reverses it.
      const wave = gsap.timeline({ defaults: { ease: "none" }, paused: true });
      const ROWS_AT = 0.3;
      // The heading plays on its own, as soon as it peeks in under Services, so people can read
      // that Work is next.
      const titleWave = gsap.timeline({ defaults: { ease: "none" }, paused: true });
      if (titleEl) {
        titleLetters.forEach((letter, index) => glitchIn(titleWave, letter, TITLE_REST, index * 0.02));
        ScrollTrigger.create({
          trigger: titleEl,
          start: "top 96%",
          onEnter: () => titleWave.timeScale(1).play(),
          onLeaveBack: () => titleWave.timeScale(1.8).reverse(),
        });
      }
      items.forEach((item, index) => {
        const name = item.querySelector(".made-name") as HTMLElement | null;
        const glyphs = gsap.utils.toArray<HTMLElement>(".made-glyph", item);
        const copy = gsap.utils.toArray<HTMLElement>(".made-copy-letter", item);
        const arrow = item.querySelector(".made-ext") as HTMLElement | null;
        const at = ROWS_AT + index * 0.42;
        glyphs.forEach((glyph, gi) => glitchIn(wave, glyph, NAME_REST, at + gi * 0.018));
        copy.forEach((letter, ci) => glitchIn(wave, letter, COPY_REST, at + 0.12 + ci * 0.008, 0.3));
        if (arrow) {
          const shift = index % GLITCH.length;
          const seq = coarse ? ["#ffffff"] : [...GLITCH.slice(shift), ...GLITCH.slice(0, shift)];
          wave.fromTo(
            arrow,
            { yPercent: 118 },
            {
              yPercent: 0,
              duration: 0.4,
              immediateRender: false,
              onUpdate() {
                const p = this.progress();
                if (coarse || p >= 0.78) {
                  arrow.style.filter = "none";
                  arrow.style.opacity = "1";
                  return;
                }
                const step = Math.min(seq.length - 1, Math.floor((p / 0.78) * seq.length));
                const hex = seq[step] ?? "#ffffff";
                arrow.style.filter = `brightness(1.8) drop-shadow(0 0 6px ${hex})`;
                arrow.style.opacity = Math.floor(p * 14) % 2 === 0 ? "1" : "0.12";
              },
              onComplete() {
                gsap.set(arrow, { autoAlpha: 1, yPercent: 0, filter: "none" });
                arrow.style.opacity = "1";
                arrow.style.filter = "none";
              },
            },
            at + 0.18,
          );
        }
        if (name) {
          const flash = { t: 0 };
          wave.to(
            flash,
            {
              t: 1,
              duration: 0.7,
              ease: "none",
              onUpdate() {
                const p = flash.t;
                const color =
                  p < 0.5 ? mixHex(NAME_REST, NAME_PINK, p * 2) : mixHex(NAME_PINK, NAME_REST, (p - 0.5) * 2);
                tint(name, color);
              },
              onComplete() {
                tint(name, NAME_REST);
              },
            },
            at + 0.22,
          );
        }
      });

      // Hovers (the gallery peek and the glowing arrow) only switch on once the rows have finished
      // glitching in, and switch off again the moment they start reversing out.
      const setReady = (on: boolean) => {
        fullRef.current = on;
        madeEl.classList.toggle("is-full", on);
        if (!on) setOpen(null);
      };
      wave.eventCallback("onComplete", () => setReady(true));

      // Hold: once the section reaches the top of the screen, scrolling further down waits until every
      // row has glitched in (scrolling back up is always allowed).
      let started = false;
      const holding = () =>
        started && wave.progress() < 1 && !wave.reversed() && madeEl.getBoundingClientRect().top <= 4;
      const onWheel = (event: WheelEvent) => {
        if (event.deltaY > 0 && holding()) event.preventDefault();
      };
      let touchY = 0;
      const onTouchStart = (event: TouchEvent) => {
        touchY = event.touches[0]?.clientY ?? 0;
      };
      const onTouchMove = (event: TouchEvent) => {
        const y = event.touches[0]?.clientY ?? touchY;
        if (y < touchY && holding()) event.preventDefault();
      };
      const DOWN_KEYS = ["ArrowDown", "PageDown", "End", " "];
      const onKey = (event: KeyboardEvent) => {
        if (DOWN_KEYS.includes(event.key) && !(event.key === " " && event.shiftKey) && holding()) event.preventDefault();
      };
      window.addEventListener("wheel", onWheel, { passive: false });
      window.addEventListener("touchstart", onTouchStart, { passive: true });
      window.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("keydown", onKey);

      // The work section is a normal block: as tall as its projects, full width, no pinning.
      // The heading and rows glitch in once as the list comes into view (and reverse if you scroll back up).
      const play = ScrollTrigger.create({
        trigger: listEl,
        start: "top 88%",
        onEnter: () => {
          started = true;
          wave.timeScale(1).play();
        },
        onLeaveBack: () => {
          setReady(false);
          wave.timeScale(1.8).reverse();
        },
      });

      gsap.matchMedia().add("(min-width: 761px)", () => {
        // Centre the closed list in the screen by setting the top padding once (and on resize).
        // The frame is top-anchored, so a gallery opening later grows the section downward only.
        const frame = madeEl.querySelector<HTMLElement>(".made-frame");
        const placeBlock = () => {
          if (!frame || !titleEl) return;
          const galleries = Array.from(listEl.querySelectorAll<HTMLElement>(".made-gallery"));
          const open = galleries.reduce((sum, g) => sum + g.offsetHeight, 0);
          const block = listEl.getBoundingClientRect().bottom - titleEl.getBoundingClientRect().top - open;
          const navClear = (document.querySelector(".nav")?.getBoundingClientRect().bottom ?? 60) + 28;
          frame.style.paddingTop = `${Math.max(navClear, Math.round((window.innerHeight - block) / 2))}px`;
        };
        placeBlock();
        document.fonts?.ready.then(placeBlock);
        window.addEventListener("resize", placeBlock);

        // Services is the layer underneath: it sticks once its first row (DESIGN) sits just under the nav,
        // and the work section scrolls up over it.
        const sheet = madeEl.closest(".stack-root")?.querySelector<HTMLElement>(".sheet") ?? null;
        const anchor = sheet?.querySelector<HTMLElement>(".sv-row") ?? sheet?.querySelector<HTMLElement>(".services-kicker") ?? null;
        const navBottom = () => {
          const nav = document.querySelector(".nav");
          return nav ? Math.round(nav.getBoundingClientRect().bottom) + 14 : 84;
        };
        const stick = () => {
          if (!sheet || !anchor) return;
          // layout offset (ignores any reveal transforms still running on the rows)
          let offset = 0;
          let el: HTMLElement | null = anchor;
          while (el && el !== sheet) {
            offset += el.offsetTop;
            el = el.offsetParent as HTMLElement | null;
          }
          if (el !== sheet) offset = anchor.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
          sheet.style.top = `${navBottom() - offset}px`;
        };
        stick();
        ScrollTrigger.addEventListener("refreshInit", stick);

        // Takeover: the moment the DESIGN row docks under the nav, the work section glides up over
        // Services by itself and fills the screen (skipped right after a reload and during nav jumps).
        const mountedAt = performance.now();
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const takeover = ScrollTrigger.create({
          trigger: anchor ?? madeEl,
          start: () => (anchor ? `top ${navBottom() + 2}px` : "top 60%"),
          onEnter: () => {
            if (reduceMotion || isJumping() || performance.now() - mountedAt < 1500) return;
            const target = Math.round(madeEl.getBoundingClientRect().top + window.scrollY);
            if (target > window.scrollY + 2) glideTo(target, 1);
          },
        });
        return () => {
          ScrollTrigger.removeEventListener("refreshInit", stick);
          takeover.kill();
          window.removeEventListener("resize", placeBlock);
          if (frame) frame.style.paddingTop = "";
          if (sheet) sheet.style.top = "";
        };
      });

      return () => {
        window.removeEventListener("wheel", onWheel);
        window.removeEventListener("touchstart", onTouchStart);
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("keydown", onKey);
        play.kill();
        fullRef.current = false;
        madeEl.classList.remove("is-full");
      };
    }, madeEl);

    return () => ctx.revert();
  }, [coarse]);

  return (
    <section className="made" id="work" ref={made}>
      <div className="made-unit">
        <div className="made-frame">
          <h2 className="made-title">
            <span className="made-title-row">
              <Letters text={TITLE} className="made-letter" />
            </span>
          </h2>
          <div className="made-body">
            <ul className="made-list" ref={list}>
              {PROJECTS.map((project, index) => {
                const on = open === index;
                return (
                  <li
                    key={`${project.name}-${index}`}
                    className={`made-item${on ? " is-on" : ""}`}
                    onMouseEnter={() => {
                      if (!coarse && fullRef.current) setOpen(index);
                    }}
                    onMouseLeave={() => {
                      if (!coarse) setOpen(null);
                    }}
                    onClick={() => {
                      if (coarse && fullRef.current) {
                        setOpen((current) => (current === index ? null : index));
                      }
                    }}
                  >
                    <div className="made-item-head">
                      <p className="made-name">
                        <Letters text={project.name} className="made-glyph" />
                      </p>
                      <div className="made-copy">
                        <p className="made-tag">
                          <Letters text={project.tagline} className="made-copy-letter" />
                        </p>
                        <p className="made-services">
                          <Letters text={project.services} className="made-copy-letter" />
                        </p>
                      </div>
                      <a
                        className="made-ext"
                        href={project.href}
                        aria-label={`Open ${project.name}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (!fullRef.current) event.preventDefault();
                        }}
                      >
                        <img src={arrowMark} alt="" />
                      </a>
                    </div>
                    <div className="made-gallery">
                      <div className="made-gallery-inner">
                        <div className="made-shots">
                          <div className="made-shot" />
                          <div className="made-shot" />
                          <div className="made-shot" />
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
