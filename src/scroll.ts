import { gsap, ScrollTrigger } from "./gsap";

/*
 * Scrolling is the browser's own (native): it runs on the compositor thread, so it stays smooth even
 * when the page is busy. This file only adds:
 *  - glideTo: a short, eased auto-scroll (used when the Work section takes over the screen),
 *  - jumpTo: nav links land on their section behind a quick stitch veil instead of scrolling past it all,
 *  - attachNavJumps: routes same-page hash links through jumpTo.
 */

function navOffset() {
  const nav = document.querySelector(".nav") as HTMLElement | null;
  if (!nav) return -72;
  return -Math.round(nav.getBoundingClientRect().top + nav.offsetHeight + 8);
}

let jumping = false;
/** True while a nav jump or glide is mid-flight (scroll-driven effects can skip their own auto-scrolls). */
export function isJumping() {
  return jumping;
}

const blockInput = (event: Event) => event.preventDefault();

/** Glide the page to a y position. Wheel/touch input is held off until it lands. */
export function glideTo(y: number, duration = 1) {
  const from = window.scrollY;
  if (Math.abs(y - from) < 2) return;
  const state = { y: from };
  jumping = true;
  window.addEventListener("wheel", blockInput, { passive: false });
  window.addEventListener("touchmove", blockInput, { passive: false });
  const done = () => {
    jumping = false;
    window.removeEventListener("wheel", blockInput);
    window.removeEventListener("touchmove", blockInput);
  };
  gsap.to(state, {
    y,
    duration,
    ease: "power3.out",
    onUpdate: () => window.scrollTo(0, state.y),
    onComplete: done,
    onInterrupt: done,
  });
}

/** Where a section should land: most just under the nav, a couple at their own spot. */
function landingY(target: Element) {
  const top = target.getBoundingClientRect().top + window.scrollY;
  if (target.id === "work") return top;
  if (target.id === "services") {
    // Land on the "SO," line so the services heading is in view (and the work section doesn't fire yet).
    // The services layer can be stuck (sticky), so measure from layout, not from where it is on screen.
    const so = target.querySelector<HTMLElement>(".services-so") ?? target.querySelector<HTMLElement>(".services-head");
    const sheet = target.closest<HTMLElement>(".sheet");
    const next = sheet?.nextElementSibling;
    if (so && sheet && next) {
      let inside = 0;
      let el: HTMLElement | null = so;
      while (el && el !== sheet) {
        inside += el.offsetTop;
        el = el.offsetParent as HTMLElement | null;
      }
      const sheetTop = next.getBoundingClientRect().top + window.scrollY - sheet.offsetHeight;
      return sheetTop + inside + navOffset() + 24;
    }
  }
  return top + navOffset();
}

let veil: HTMLDivElement | null = null;
function getVeil() {
  if (veil?.isConnected) return veil;
  veil = document.createElement("div");
  veil.className = "nav-veil";
  veil.setAttribute("aria-hidden", "true");
  veil.innerHTML = '<span class="nav-veil-mark swap-stitches"><i></i><i></i><i></i><i></i></span>';
  document.body.appendChild(veil);
  return veil;
}

/** Nav "magic": a quick veil fades in, the page lands on the section instantly, the veil lifts. */
export function jumpTo(target: Element | number) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const y = typeof target === "number" ? target : Math.max(0, Math.round(landingY(target)));
  const land = () => {
    jumping = true;
    window.scrollTo(0, y);
    ScrollTrigger.update();
    window.setTimeout(() => {
      jumping = false;
    }, 120);
  };
  if (reduce) {
    land();
    return;
  }
  const v = getVeil();
  const mark = v.querySelector(".nav-veil-mark");
  gsap.killTweensOf([v, mark]);
  gsap
    .timeline()
    .set(v, { display: "grid" })
    .to(v, { opacity: 1, duration: 0.28, ease: "power2.in" })
    .fromTo(mark, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.18, ease: "back.out(2)" }, 0.08)
    .add(land)
    .to(mark, { scale: 0.6, opacity: 0, duration: 0.16, ease: "power1.in" }, "+=0.12")
    .to(v, { opacity: 0, duration: 0.5, ease: "power2.out" }, "<0.04")
    .set(v, { display: "none" });
}

/** Same-page hash links (#work, #services…) jump instead of scrolling through everything. */
export function attachNavJumps() {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return;
    const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!link) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || url.pathname !== window.location.pathname) return;
    if (!url.hash) return;
    const target = url.hash === "#top" ? 0 : document.querySelector(url.hash);
    if (target === null) return;
    event.preventDefault();
    history.replaceState(null, "", url.hash);
    jumpTo(target);
  };
  document.addEventListener("click", onClick);
  return () => document.removeEventListener("click", onClick);
}
