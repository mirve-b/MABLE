import { SayBubble } from "./Shared";
import { useLayoutEffect, useRef } from "react";
import ashoo from "../assets/deco/ashoo.webp";
import mirve from "../assets/deco/mirve.webp";
import { gsap } from "../gsap";
import { PINK, riseLetters } from "../letters";
import { isCoarsePointer, useLite } from "../perf";
import { attachTeamWave } from "../teamWave";

const TITLE = "Meet the troublemakers.";

export function Team() {
  const root = useRef<HTMLElement>(null);
  const waveRef = useRef<HTMLCanvasElement>(null);
  const lite = useLite();

  useLayoutEffect(() => {
    const section = root.current;
    const canvas = waveRef.current;
    // lite and touch screens (tablets): no pixel flow behind the girls
    if (!section || !canvas || lite || isCoarsePointer()) return;
    return attachTeamWave(canvas);
  }, [lite]);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const coarse = isCoarsePointer();

    const ctx = gsap.context(() => {
      const letters = gsap.utils.toArray<HTMLElement>(".team-title .hero-letter");
      gsap.set(letters, { yPercent: 118, color: PINK });
      const title = gsap.timeline({
        scrollTrigger: { trigger: ".team-title", start: "top 85%", toggleActions: "play none none reverse" },
      });
      riseLetters(letters, 0, title, coarse);

      // The besties rise into frame with the scroll.
      const rise = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: section, start: "top 90%", end: "top 10%", scrub: 0.6 },
      });
      rise.fromTo(".tm-ayesha", { yPercent: 22, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1 }, 0);
      rise.fromTo(".tm-mirve", { yPercent: 28, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1 }, 0.06);
      rise.fromTo(".tm-copy.is-ayesha", { autoAlpha: 0, x: -24 }, { autoAlpha: 1, x: 0 }, 0.5);
      rise.fromTo(".tm-copy.is-mirve", { autoAlpha: 0, x: 24 }, { autoAlpha: 1, x: 0 }, 0.42);

      gsap.fromTo(
        ".tm-bubble",
        { autoAlpha: 0, scale: 0.4, rotation: -10 },
        {
          autoAlpha: 1,
          scale: 1,
          rotation: 0,
          duration: 0.6,
          ease: "back.out(2)",
          scrollTrigger: { trigger: section, start: "top 35%", toggleActions: "play none none reverse" },
        },
      );
    }, section);
    return () => ctx.revert();
  }, []);

  return (
    <section className="team-section" id="team" ref={root}>
      <canvas className="tm-wave" ref={waveRef} aria-hidden="true" />
      <h2 className="team-title">
        <span className="hero-line">
          <span className="hero-line-row">
            {Array.from(TITLE).map((char, index) =>
              char === " " ? (
                <span key={index} className="hero-space" />
              ) : (
                <span key={index} className="hero-letter">
                  {char}
                </span>
              ),
            )}
          </span>
        </span>
      </h2>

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
          <p className="tm-bio">So we decided to give them better clothes</p>
          <p className="tm-role">
            Creative director x
            <br />
            engineer
          </p>
        </div>
      </div>
    </section>
  );
}
