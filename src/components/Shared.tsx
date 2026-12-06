import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { gsap, ScrollTrigger } from "../gsap";
import { glideTo, isJumping } from "../scroll";
import lemon from "../assets/deco/lemon.webp";
import workNote from "../assets/deco/work-note.webp";
import { STEPS } from "../content";
import { MASK_ORDER } from "../grid/masks";
import type { GridPhase } from "./PixelGrid";
import { StitchCanvas } from "./StitchCanvas";
import { StitchSparkles } from "./StitchSparkles";
import "../process.css";
import "../footer.css";

/** Sections that look the same on desktop and on phones (desktop adds its scroll animations on top). */

/**
 * A speech bubble set in the house type (serif caps + one script word), drawn in CSS so it matches
 * the rest of the site instead of a cut-out lettering image.
 */
export function SayBubble({ caps, script, className }: { caps: string; script: string; className?: string }) {
  return (
    <span className={`say ${className ?? ""}`} role="img" aria-label={`${caps} ${script}`}>
      <span className="say-in" aria-hidden="true">
        <span className="say-caps">{caps}</span>
        <span className="say-script">{script}</span>
      </span>
    </span>
  );
}

/**
 * How we work: four step cards that stack as you scroll. Each card slides up and lands on the one
 * before it with a little tilt; the card underneath steps back (shrinks a touch and dims), like papers
 * piling up on a desk. Plain sticky layout; the tilt and step-back are scrubbed with the scroll.
 */
export function ProcessSection() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const host = root.current;
    if (!host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cards = gsap.utils.toArray<HTMLElement>(".ps-card", host);
    const stack = host.querySelector<HTMLElement>(".ps-stack");
    // On the phone site the cards are held in place by a scroll-linked translate instead of
    // position: sticky. iOS Safari tints its top and bottom bars with the colour of any sticky
    // element under them, and the pastel cards were turning the bars blue and pink.
    const hold = !!host.closest(".ms") && CSS.supports("animation-timeline: scroll()");
    const stickAt = (el: HTMLElement) => {
      const cs = getComputedStyle(el);
      return parseFloat(hold ? cs.scrollMarginTop : cs.top) || 100;
    };
    let measure = () => undefined as void;
    let ro: ResizeObserver | undefined;
    if (hold && stack) {
      measure = () => {
        const top = stack.getBoundingClientRect().top + window.scrollY;
        const bottom = top + stack.clientHeight - parseFloat(getComputedStyle(stack).paddingBottom);
        cards.forEach((card) => {
          const cardTop = top + card.offsetTop;
          card.style.setProperty("--from", `${Math.max(0, cardTop - stickAt(card))}px`);
          card.style.setProperty("--len", `${Math.max(0, bottom - cardTop - card.offsetHeight)}px`);
        });
      };
      measure();
      ro = new ResizeObserver(() => measure());
      ro.observe(stack);
      ro.observe(document.body);
    }
    const ctx = gsap.context(() => {
      cards.forEach((card, i) => {
        const rest = REST_TILT[i % REST_TILT.length]!;
        const stickTop = () => stickAt(card);
        // landing: comes in tilted the other way and settles onto the pile
        gsap.fromTo(
          card,
          { rotate: rest + (i % 2 ? -5 : 5), scale: 1.03 },
          {
            rotate: rest,
            scale: 1,
            ease: "none",
            scrollTrigger: { trigger: card, start: "top bottom", end: () => `top ${stickTop()}px`, scrub: 0.5 },
          },
        );
        // stepping back while the next card lands on top
        const next = cards[i + 1];
        if (!next) return;
        gsap.to(card, {
          "--dim": 0.45,
          "--push": 0.93,
          ease: "none",
          scrollTrigger: {
            trigger: next,
            start: "top bottom",
            end: () => `top ${stickAt(next)}px`,
            scrub: 0.5,
          },
        });
      });
    }, host);
    return () => {
      ro?.disconnect();
      ctx.revert();
    };
  }, []);

  return (
    <section className="ps" id="process" aria-label="How we work" ref={root}>
      <header className="ps-head">
        <p className="ps-kicker">The process</p>
        <h2 className="ps-title">
          How we <em>work</em>
        </h2>
        <p className="ps-sub">Four steps, one studio. No mysterious handoffs, from first thought to final click.</p>
      </header>

      <ol className="ps-stack">
        {STEPS.map((step, i) => (
          <li
            key={step.n}
            className="ps-card"
            style={{ "--tone": step.tone, "--i": i, "--tilt": `${REST_TILT[i % REST_TILT.length]}deg` } as CSSProperties}
          >
            <span className="ps-ghost" aria-hidden="true">
              {step.n}
            </span>
            <div className="ps-left">
              <p className="ps-step">
                Step <b>{step.n}</b> <span>/ 0{STEPS.length}</span>
              </p>
              <h3 className="ps-name">{step.title}</h3>
              <p className="ps-lede">{step.lede}</p>
            </div>
            <div className="ps-right">
              <p className="ps-body">{step.body}</p>
              <ul className="ps-tags">
                {step.tags.map((tag) => (
                  <li key={tag}>
                    <i aria-hidden="true" />
                    {tag}
                  </li>
                ))}
              </ul>
            </div>
            {i === 0 && <img className="ps-lemons" src={lemon} alt="" />}
            {i === STEPS.length - 1 && (
              <img
                className="ps-note"
                src={workNote}
                alt="No mysterious handoffs. Just a collaborative process from first thought to final click."
              />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

// each card rests at its own slight angle, so the pile looks hand-stacked
const REST_TILT = [-1.4, 1, -0.6, 1.3];

/** End of the home page: one quiet pointer to the FAQ page (the footer below carries the contact CTA). */
export function FaqLink() {
  return (
    <section className="qa" aria-labelledby="qa-title">
      <p className="qa-kicker">Before we start</p>
      <h2 className="qa-title" id="qa-title">
        Got any <em>questions</em> or doubts?
      </h2>
      {/* two doors: the FAQ, and the work (the people and brands we've made things for) */}
      <div className="qa-doors">
        <a className="qa-door" href="/faq">
          <span className="qa-door-name">
            The FAQ <span aria-hidden="true">→</span>
          </span>
          <span className="qa-door-note">Answers to the things people usually ask</span>
        </a>
        <a className="qa-door" href="#work">
          <span className="qa-door-name">
            Meet our clients <span aria-hidden="true">→</span>
          </span>
          <span className="qa-door-note">See who we’ve made things for</span>
        </a>
      </div>
    </section>
  );
}

/**
 * The stitched mark, as on the splash screen: it pixelates in when the footer takes over the screen,
 * hover stirs it up and bursts pixels, and a tap swaps the design.
 */
function FooterMark({ on }: { on: boolean }) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<GridPhase>("enter");
  const calm = useRef(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const next = () => setIndex((i) => (i + 1) % MASK_ORDER.length);

  // every time the footer arrives, the mark pixelates in fresh
  useEffect(() => {
    if (on) setPhase(calm.current ? "idle" : "enter");
  }, [on]);

  return (
    <button
      type="button"
      className="ft-mark"
      aria-label="Mable. Tap to change the design."
      onClick={() => {
        if (!on || phase !== "idle") return;
        if (calm.current) next();
        else setPhase("leave");
      }}
    >
      {on && (
        <StitchCanvas
          key={index}
          mask={MASK_ORDER[index] ?? "mable"}
          phase={calm.current ? "idle" : phase}
          onEntered={() => setPhase("idle")}
          onLeft={() => {
            next();
            setPhase("enter");
          }}
        />
      )}
    </button>
  );
}

const EXPLORE = [
  ["About", "#about"],
  ["Work", "#work"],
  ["Services", "#services"],
  ["How we work", "#process"],
  ["FAQ", "/faq"],
] as const;

const BRAND_LINKS = [
  ["Brand strategy", "/brand#strategy"],
  ["Colours & type", "/brand#colour"],
  ["Pixels & stitches", "/brand#pixels"],
] as const;

/**
 * The footer takes over the screen: scroll a little way into it and the page glides it up to fill the
 * window, the panel grows to full size, the links and the ask come in one after another, and the
 * stitched MABLE pixelates in at the very end. Scrolling back up resets it, so it plays again next time.
 *
 * `simple` (the phone site): no takeover, no interactive mark — the ask, the links, the legal line and a
 * small stitched wordmark, all just there.
 */
export function SiteFooter({ simple = false }: { simple?: boolean }) {
  const root = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(simple);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || simple) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const mountedAt = performance.now();
    // The FAQ band right before the footer gets its moment first: the takeover starts once that band's
    // top has reached the nav (falls back to the footer itself where there is no band).
    const lead = el.previousElementSibling?.classList.contains("qa") ? (el.previousElementSibling as HTMLElement) : null;
    const navBottom = () => Math.round(document.querySelector(".nav")?.getBoundingClientRect().bottom ?? 72);
    const trigger = ScrollTrigger.create({
      trigger: lead ?? el,
      start: () => (lead ? `top ${navBottom()}px` : "top 70%"),
      onEnter: () => {
        setInView(true);
        // glide the rest of the way (not on touch, not during a nav jump, not right after a reload)
        if (calm || touch || isJumping() || performance.now() - mountedAt < 1500) return;
        glideTo(Math.round(el.getBoundingClientRect().top + window.scrollY), 0.9);
      },
      onLeaveBack: () => setInView(false),
    });
    return () => trigger.kill();
  }, [simple]);

  let k = 0;
  const step = () => ({ "--k": k++ }) as CSSProperties;

  return (
    <footer className={`ft${inView ? " is-in" : ""}${simple ? " is-simple" : ""}`} ref={root}>
      <div className="ft-sheet">
        <div className="ft-top">
          <div className="ft-grid">
            <nav className="ft-col" aria-label="Explore">
              <p className="ft-label" style={step()}>
                Explore
              </p>
              {EXPLORE.map(([label, href]) => (
                <a key={href} href={href} style={step()}>
                  {label}
                </a>
              ))}
            </nav>
            <nav className="ft-col" aria-label="The Mable brand">
              <p className="ft-label" style={step()}>
                The brand
              </p>
              <a className="ft-feature" href="/brand" style={step()}>
                Brand guide <span aria-hidden="true">↗</span>
              </a>
              {BRAND_LINKS.map(([label, href]) => (
                <a key={href} href={href} style={step()}>
                  {label}
                </a>
              ))}
            </nav>
          </div>
          <a className="ft-cta" href="/contact" style={step()}>
            <span className="ft-cta-kicker">Got an idea?</span>
            <span className="ft-cta-big">
              Let’s make something <em>iconic</em> <span aria-hidden="true">→</span>
            </span>
            <span className="ft-tag">DESIGN X CODE STUDIO BY MIRVÉ</span>
          </a>
        </div>

        <div className="ft-legal" style={step()}>
          <span>© 2026 Mable Studio</span>
          <a href="#top">Back to top ↑</a>
        </div>

        {simple ? (
          <span className="ft-wordmark" role="img" aria-label="Mable" />
        ) : (
          <div className="ft-stage">
            <FooterMark on={inView} />
            <p className="ft-hint" aria-hidden="true">
              <span className="is-hover">hover to stir it up · </span>tap to change it
            </p>
          </div>
        )}
      </div>
      {!simple && <StitchSparkles />}
    </footer>
  );
}
