import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ABOUT, CONCEPT } from "../content";
import { Bow, PixelWings } from "./Satin";
import "../story.css";

const OBSESSIONS = ["Brands", "Websites", "Apps", "Other obsessions"];

/** Sets the last word of a line in script, the way the editorial posters mix caps and calligraphy. */
function withScriptEnding(text: string) {
  const cut = text.trimEnd().lastIndexOf(" ");
  return (
    <>
      {text.slice(0, cut + 1)}
      <em className="st-script-word">{text.slice(cut + 1)}</em>
    </>
  );
}

const STEPS = 3;
const ZERO = ["Z", "E", "R", "O"];

/**
 * About, split in two. The left half is sticky and cross-fades its big title (About us → Concept → Zero);
 * the right half scrolls the words, one step per screen. An IntersectionObserver picks the step crossing
 * the middle of the screen; everything else is CSS transitions on opacity/transform (no scroll handlers,
 * no scrubbing, nothing animating layout or filters).
 */
export function SplitStory() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState<boolean[]>(() => Array(STEPS).fill(false));

  useEffect(() => {
    const host = root.current;
    if (!host) return;
    const steps = Array.from(host.querySelectorAll<HTMLElement>(".st-step"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const i = Number((entry.target as HTMLElement).dataset.step);
          setActive(i);
          setSeen((prev) => (prev[i] ? prev : prev.map((v, k) => (k === i ? true : v))));
        }
      },
      // a step is "current" while it crosses the middle of the screen
      { rootMargin: "-45% 0px -45% 0px" },
    );
    steps.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // exactly one title is on; the ones before it have slid up and out, the ones after wait below
  const titleState = (i: number) => (i === active ? "is-on" : i < active ? "is-past" : "is-next");
  const stepClass = (i: number) => `st-step${seen[i] ? " is-seen" : ""}${i === active ? " is-active" : ""}`;

  return (
    <section className="st" id="about" ref={root} aria-label="About Mable">
      <span className="st-anchor" id="made-by-artists" aria-hidden="true" />

      {/* left: the sticky titles */}
      <div className="st-left">
        {/* a huge outlined step number that rolls like an odometer */}
        <div className="st-ghost" aria-hidden="true">
          <span>0</span>
          <span className="st-ghost-window">
            <span className="st-ghost-roll" style={{ "--a": active } as CSSProperties}>
              <span>1</span>
              <span>2</span>
              <span>3</span>
            </span>
          </span>
        </div>


        <PixelWings className="st-wings" />

        <div className="st-titles">
          <div className={`st-title is-about ${titleState(0)}`}>
            <h2 className="st-display" aria-label="About us">
              <span className="st-caps">About</span>
              <span className="st-script">us</span>
            </h2>
          </div>
          <div className={`st-title is-concept ${titleState(1)}`}>
            <h2 className="st-display" aria-label="The concept">
              <span className="st-script is-lead">The</span>
              <span className="st-caps">Concept</span>
            </h2>
          </div>
          <div className={`st-title is-zero ${titleState(2)}`}>
            <span className="st-zero" aria-label="Zero">
              {ZERO.map((ch, i) => (
                <span key={i} aria-hidden="true" style={{ "--i": i } as CSSProperties}>
                  {ch}
                </span>
              ))}
            </span>
            <span className="st-zero-sub">
              <em className="st-script-word">interest in</em> ordinary.
            </span>
          </div>
        </div>

        <div className="st-progress" aria-hidden="true">
          <span className="st-count">{String(active + 1).padStart(2, "0")}</span>
          <span className="st-track">
            <i style={{ "--p": (active + 1) / STEPS } as CSSProperties} />
          </span>
          <span className="st-count is-total">{String(STEPS).padStart(2, "0")}</span>
        </div>
      </div>

      {/* right: one step per screen */}
      <div className="st-right">
        <article className={stepClass(0)} data-step="0">
          <p className="st-kicker">About us</p>
          <p className="st-copy">{withScriptEnding(ABOUT)}</p>
          <Bow className="st-sticker is-bow-a" />
        </article>

        <article className={stepClass(1)} data-step="1">
          <p className="st-kicker">The concept</p>
          <h3 className="st-lead">
            Why fit <em className="st-script-word">in?</em>
          </h3>
          <p className="st-copy is-small is-dropcap">{CONCEPT}</p>
          <Bow className="st-sticker is-bow-b" />
        </article>

        <article className={stepClass(2)} data-step="2">
          <p className="st-kicker">What we make</p>
          <ol className="st-tags">
            {OBSESSIONS.map((text, i) => (
              <li key={text}>
                <span>{text}</span>
                <i aria-hidden="true">{String(i + 1).padStart(2, "0")}</i>
              </li>
            ))}
          </ol>
          <p className="st-copy is-small">No templates, no beige. Just things made with a little too much care.</p>
          <Bow className="st-sticker is-bow-c" />
        </article>
      </div>
    </section>
  );
}
