import { useLayoutEffect, useRef, type CSSProperties } from "react";
import arrowMark from "../assets/deco/arrow.svg";
import menuMark from "../assets/deco/menu.svg";
import rabbitMark from "../assets/deco/rabbit.svg";
import stitchMark from "../assets/pixel.svg";
import bowGarland from "../assets/deco/bow-garland.webp";
import bowSingle from "../assets/deco/bow-single.webp";
import { BRAND_COLOURS } from "../brand";
import { CursorFx } from "./CursorFx";
import { Nav } from "./Nav";
import { isCoarsePointer } from "../perf";
import { gsap, ScrollTrigger } from "../gsap";
import "../contact.css";
import "../brand.css";

const STRATEGY = [
  { k: "For", v: "Brands and founders who want more than a template." },
  { k: "Promise", v: "Maximal, high-fidelity work with real 2D art." },
  { k: "Process", v: "Design and code, one team." },
];

const ICONS = [
  { name: "Menu", note: "Nav", src: menuMark },
  { name: "Stitch", note: "Signature", src: stitchMark },
  { name: "Arrow", note: "Action", src: arrowMark },
];

const TYPE = [
  {
    name: "Cormorant Garamond",
    role: "Display",
    sample: "The internet is too interesting.",
    cls: "is-serif",
  },
  {
    name: "Pinyon Script",
    role: "Accent · one word",
    sample: "a little less predictable.",
    cls: "is-script",
  },
  {
    name: "42dot Sans",
    role: "Body & UI",
    sample: "Design. Develop. Deploy.",
    cls: "is-sans",
  },
];

function Head({ n, id, title }: { n: string; id: string; title: string }) {
  return (
    <div className="bg-head" id={id}>
      <span className="bg-n">{n}</span>
      <h2>{title}</h2>
    </div>
  );
}

/** Wide enough and tall enough for the sideways book; anything smaller reads top to bottom. */
const SIDEWAYS = "(min-width: 861px) and (min-height: 560px)";

export function BrandPage() {
  const coarse = isCoarsePointer();
  const book = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);

  // Scrolling down moves the book sideways: the page pins and the track of panels slides left.
  useLayoutEffect(() => {
    const host = book.current;
    const row = track.current;
    if (!host || !row) return;
    const mm = gsap.matchMedia();
    mm.add(SIDEWAYS, () => {
      const distance = () => Math.max(0, row.scrollWidth - window.innerWidth);
      gsap.to(row, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: host,
          start: "top top",
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.7,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (bar.current)
              bar.current.style.transform = `scaleX(${self.progress})`;
          },
        },
      });
    });
    // fonts and images change panel widths once they land
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener("load", refresh);
    return () => {
      window.removeEventListener("load", refresh);
      mm.revert();
    };
  }, []);

  useLayoutEffect(() => {
    document.documentElement.classList.add("is-contact");
    if (coarse) document.documentElement.classList.add("is-coarse");
    return () => {
      document.documentElement.classList.remove("is-contact", "is-coarse");
    };
  }, [coarse]);

  return (
    <>
      <Nav />
      <main className="bg" ref={book}>
        <div className="bg-track" ref={track}>
          <header className="bg-intro">
            <p className="ct-kicker">
              <span className="ct-pixel" aria-hidden="true" />
              Brand guide
            </p>
            <h1 className="ct-title">
              Mable,
              <br />
              in a nutshell.
            </h1>
            <p className="ct-lede">How Mable looks and sounds.</p>
            <span className="bg-soon">Full brand book · coming soon</span>
          </header>

          <section className="bg-sec is-strategy">
            <Head n="01" id="strategy" title="Strategy" />
            <div className="bg-cards">
              {STRATEGY.map((item) => (
                <article className="bg-card" key={item.k}>
                  <h3>{item.k}</h3>
                  <p>{item.v}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="bg-sec is-logo">
            <Head n="02" id="logo" title="Logo & wordmark" />
            <div className="bg-logo-sets">
              <div>
                <h3 className="bg-sub is-first">Logo</h3>
                <div className="bg-logo-row">
                  {["is-dark", "is-light"].map((tone) => (
                    <div key={tone} className={`bg-logo ${tone}`}>
                      <span
                        className="bg-bunny"
                        style={
                          { "--icon": `url("${rabbitMark}")` } as CSSProperties
                        }
                      />
                    </div>
                  ))}
                </div>
                <p className="bg-note">
                  The bunny. On ink or pink. Give it room.
                </p>
              </div>
              <div>
                <h3 className="bg-sub">Wordmark</h3>
                <div className="bg-logo-row">
                  <div className="bg-logo is-dark">
                    <span className="bg-wordmark" />
                  </div>
                  <div className="bg-logo is-light">
                    <span className="bg-wordmark" />
                  </div>
                </div>
                <p className="bg-note">
                  MABLE. in cross-stitch. Never stretch it.
                </p>
              </div>
              <div>
                <h3 className="bg-sub">Icons</h3>
                <ul className="bg-icons">
                  {ICONS.map((icon) => (
                    <li key={icon.name}>
                      <span
                        className="bg-icon"
                        style={
                          { "--icon": `url("${icon.src}")` } as CSSProperties
                        }
                      />
                      <span className="bg-icon-name">{icon.name}</span>
                      <span className="bg-icon-note">{icon.note}</span>
                    </li>
                  ))}
                </ul>
                <p className="bg-note">Stitched like the logo. Pink on ink.</p>
              </div>
            </div>
          </section>

          <section className="bg-sec is-colour">
            <Head n="03" id="colour" title="Colour" />
            <div className="bg-swatch-sets">
              {BRAND_COLOURS.map((g) => (
                <div key={g.group} className="bg-swatch-group">
                  <h3 className="bg-swatch-label">{g.group}</h3>
                  <ul className="bg-swatches">
                    {g.colours.map((c) => (
                      <li
                        key={c.hex}
                        className="bg-swatch"
                        style={{ "--c": c.hex } as CSSProperties}
                      >
                        <span className="bg-swatch-chip" />
                        <span className="bg-swatch-name">{c.name}</span>
                        <span className="bg-swatch-hex">{c.hex}</span>
                        <span className="bg-swatch-role">{c.role}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-sec is-type">
            <Head n="04" id="type" title="Type" />
            <ul className="bg-type">
              {TYPE.map((t) => (
                <li key={t.name}>
                  <span className="bg-type-meta">
                    {t.name}
                    <small>{t.role}</small>
                  </span>
                  <span className={`bg-type-sample ${t.cls}`}>{t.sample}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-sec is-pixels">
            <Head n="05" id="pixels" title="Pixels & stitches" />
            <div className="bg-pixels">
              <div className="bg-pixel-card">
                <span className="bg-cross" />
                <h3>The stitch</h3>
                <p>Logo, icons, cursor, sparkles.</p>
              </div>
              <div className="bg-pixel-card">
                <span className="bg-square" />
                <h3>The pixel</h3>
                <p>Glitter, trails, glows. Square, on the grid.</p>
              </div>
            </div>
          </section>

          <section className="bg-sec is-bows">
            <Head n="06" id="bows" title="Ribbons & bows" />
            <div className="bg-bows">
              <figure className="bg-bow-card is-single">
                <img
                  src={bowSingle}
                  alt="A single ivory satin bow"
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
                <figcaption>
                  <h3>The bow</h3>
                  <p>The finishing touch.</p>
                </figcaption>
              </figure>
              <figure className="bg-bow-card is-garland">
                <img
                  src={bowGarland}
                  alt="Ivory satin bows strung on one ribbon"
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
                <figcaption>
                  <h3>The garland</h3>
                  <p>A divider. Once or twice a page.</p>
                </figcaption>
              </figure>
            </div>
            <p className="bg-note">Ivory satin on ink. Never recoloured.</p>
          </section>

          <section className="bg-sec is-voice">
            <Head n="07" id="voice" title="Voice" />
            <p className="bg-voice">
              High fidelity, maximal and a little retro-futuristic. We sound the way we design: Y2K sparkle,
              out-of-the-box ideas and <em>real 2D art</em> in everything we ship, said in short, direct lines.
            </p>
          </section>

          <footer className="bg-end">
            <p>This is the vibe.</p>
            <a className="ct-send" href="/contact">
              Start a project <span aria-hidden="true">→</span>
            </a>
          </footer>
        </div>
        <span className="bg-progress" aria-hidden="true">
          <span ref={bar} />
        </span>
      </main>
      {!coarse && <CursorFx />}
    </>
  );
}
