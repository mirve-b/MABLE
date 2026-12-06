import { WING_COLORS } from "../grid/colors";
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import aboutHeading from "../assets/deco/about-us-heading-web.png";
import ashoo from "../assets/deco/ashoo.webp";
import lemon from "../assets/deco/lemon.webp";
import mirve from "../assets/deco/mirve.webp";
import { ABOUT, CONCEPT, CONCEPT_LEAD, PROJECTS, SERVICES } from "../content";
import { MobileMark } from "./MobileMark";
import { Nav } from "./Nav";
import { FaqLink, ProcessSection, SiteFooter, SayBubble } from "./Shared";
import "../mobile.css";

const TWINKLE_COLOURS = [...WING_COLORS];
const TWINKLE_SHAPES = ["is-square", "is-cross", "is-diamond", "is-square"];
const TWINKLES = 22;

/**
 * The phone site: short, clean, calm. Hero → about → services → work → process → contact.
 * No canvases running, no scroll scenes: one painted pixel edge, and soft fade-up intros
 * (children of each block arrive one after another) when a block scrolls into view.
 */
export function MobileSite() {
  const root = useRef<HTMLDivElement>(null);
  const twinkles = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.add("is-contact", "is-mobile-site");
    window.scrollTo(0, 0);
    const host = root.current;
    if (!host) return;

    // each [data-in] block: its children rise in one after another
    const blocks = Array.from(host.querySelectorAll<HTMLElement>("[data-in]"));
    blocks.forEach((block) => {
      Array.from(block.children).forEach((child, i) => (child as HTMLElement).style.setProperty("--k", String(i)));
    });
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    blocks.forEach((el) => io.observe(el));
    // little pixels and shapes that sparkle at random places, at random times
    const field = twinkles.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
    const place = (el: HTMLElement) => {
      const size = 3 + Math.round(Math.random() * 3) * 2;
      el.className = `ms-twinkle ${pick(TWINKLE_SHAPES)}`;
      el.style.left = `${(Math.random() * 96 + 2).toFixed(1)}%`;
      el.style.top = `${(Math.random() * 54 + 4).toFixed(1)}%`; // keep clear of the words at the bottom
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.setProperty("--c", pick(TWINKLE_COLOURS));
      el.style.animationDuration = `${(2.2 + Math.random() * 3.4).toFixed(2)}s`;
    };
    const onLoop = (event: AnimationEvent) => place(event.target as HTMLElement);
    if (field && !reduce) {
      for (let i = 0; i < TWINKLES; i += 1) {
        const el = document.createElement("span");
        place(el);
        el.style.animationDelay = `${(Math.random() * 4).toFixed(2)}s`;
        field.appendChild(el);
      }
      field.addEventListener("animationiteration", onLoop);
    }

    const frame = requestAnimationFrame(() => host.classList.add("is-ready"));
    return () => {
      cancelAnimationFrame(frame);
      field?.removeEventListener("animationiteration", onLoop);
      field?.replaceChildren();
      io.disconnect();
      html.classList.remove("is-contact", "is-mobile-site");
    };
  }, []);

  return (
    <>
      <Nav />
      <div className="ms" ref={root}>
        {/* ---------- hero ---------- */}
        <header className="ms-hero" id="top">
          <div className="ms-twinkles" ref={twinkles} aria-hidden="true" />
          <div className="ms-hero-center">
            <div className="ms-mark-wrap ms-in" style={{ "--d": 0 } as CSSProperties}>
              <MobileMark className="ms-logo" />
            </div>
            <p className="ms-hero-tag ms-in" style={{ "--d": 0.9 } as CSSProperties}>
              Design x code studio
            </p>
          </div>
          <div className="ms-hero-note ms-in" style={{ "--d": 1.15 } as CSSProperties}>
            <span className="ms-tape" aria-hidden="true" />
            <h1 className="ms-hero-title">
              The internet is too interesting
              <br />
              to be this boring!!
            </h1>
            <a className="ms-cta" href="/contact">
              <img className="ms-cta-lemons" src={lemon} alt="" />
              Start a project!
            </a>
          </div>
        </header>

        {/* ---------- about, concept and the besties share one rounded sheet of folded paper ---------- */}
        <div className="ms-paper">
          {/* ---------- the besties ---------- */}
          <section className="ms-team" id="team" data-in data-fx="team">
            <p className="ms-kicker">Meet the troublemakers</p>
            <div className="tm-comp">
              <img className="tm-figure tm-mirve" src={mirve} alt="Mirvé" />
              <img className="tm-figure tm-ayesha" src={ashoo} alt="Ayesha" />
              <SayBubble className="tm-bubble" caps="The iconic" script="besties." />
              <div className="tm-copy is-ayesha">
                <p className="tm-name">Ayesha</p>
                <p className="tm-bio">We just got tired of seeing good ideas dressed badly.</p>
                <p className="tm-role">
                  Graphic artist
                  <br />
                  &amp;designer
                </p>
              </div>
              <div className="tm-copy is-mirve">
                <p className="tm-name">Mirvé</p>
                <p className="tm-bio">So we decided to give them better clothes.</p>
                <p className="tm-role">
                  Creative director x
                  <br />
                  engineer
                </p>
              </div>
            </div>
          </section>

          {/* ---------- about + concept ---------- */}
          <section className="ms-sec ms-about" id="about" data-in data-fx="about">
            <div className="ms-about-box">
              <img className="ms-about-heading" src={aboutHeading} alt="About us" />
              <p>{ABOUT}</p>
            </div>
            <div className="ms-concept">
              <p className="ms-label">Concept</p>
              <p className="ms-concept-lead">{CONCEPT_LEAD}</p>
              <p>{CONCEPT}</p>
            </div>
          </section>
        </div>

        {/* ---------- services ---------- */}
        <section className="ms-sec" id="services">
          <div className="ms-head" data-in data-fx="head">
            <p className="ms-kicker">Services</p>
            <h2>
              What we <em>do</em>
            </h2>
          </div>
          <ol className="ms-list" data-in data-fx="rows">
            {SERVICES.map((service, i) => (
              <li key={service.title} style={{ "--tone": service.tone } as CSSProperties}>
                <a href={`/services/${service.slug}`}>
                  <span className="ms-n">{String(i + 1).padStart(2, "0")}</span>
                  <span className="ms-row-main">
                    <span className="ms-row-title">{service.title}</span>
                    <span className="ms-row-sub">{service.tags.join(" · ")}</span>
                  </span>
                  <span className="ms-cross" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- work ---------- */}
        <section className="ms-sec" id="work">
          <div className="ms-head" data-in data-fx="head">
            <p className="ms-kicker">Work</p>
            <h2>
              Things we’ve <em>made</em>
            </h2>
          </div>
          <ul className="ms-list" data-in data-fx="rows">
            {PROJECTS.map((project, i) => (
              <li key={i}>
                <a href={project.href}>
                  <span className="ms-n">{String(i + 1).padStart(2, "0")}</span>
                  <span className="ms-row-main">
                    <span className="ms-row-title">{project.name}</span>
                    <span className="ms-row-sub">{project.tagline}</span>
                  </span>
                  <span className="ms-arrow" aria-hidden="true">
                    ↗
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- process: the same stacked cards as desktop ---------- */}
        <ProcessSection />

        <div className="ms-invite" data-in>
          <FaqLink />
        </div>

        <SiteFooter simple />
      </div>
    </>
  );
}
