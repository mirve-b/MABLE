import { lazy, Suspense, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Billboard } from "./components/Billboard";
import { ContactPage } from "./components/ContactPage";
import { FaqPage } from "./components/FaqPage";
import { BrandPage } from "./components/BrandPage";
import { CaseStudyPage, ServicePage } from "./components/DetailPages";
import { CursorFx } from "./components/CursorFx";
import { GridExport } from "./components/GridExport";
import { Hero } from "./components/Hero";
import { Intro } from "./components/Intro";
import { WandLayer } from "./components/LiquidBackground";
import { MobileSite } from "./components/MobileSite";
import { Marquee } from "./components/Marquee";
import { Nav } from "./components/Nav";
import { SplitStory } from "./components/SplitStory";
import { ScrollGlow } from "./components/ScrollGlow";
import { Sheet } from "./components/Sheet";
import { Team } from "./components/Team";
import { ScrollTrigger } from "./gsap";
import { isCoarsePointer, useLite } from "./perf";
import { attachNavJumps, jumpTo } from "./scroll";
import "./home.css";
import { introHeight, peekView, rememberView, shouldPlayIntroSplash } from "./view";

// the client portal loads on its own, so the main site never downloads Supabase
const Portal = lazy(() => import("./portal/Portal"));

const isGridExport =
  new URLSearchParams(window.location.search).get("export") === "grid";

// The phone site is for touch phones only. Desktops always get the desktop site, at any window size
// (its own CSS reflows for narrow windows); tablets in landscape get it too.
const PHONE_QUERY = "(hover: none) and (pointer: coarse) and (max-width: 900px)";
const subscribePhone = (onChange: () => void) => {
  const mq = window.matchMedia(PHONE_QUERY);
  mq.addEventListener("change", onChange);
  // backup: some browsers only fire the media change on their next paint
  window.addEventListener("resize", onChange);
  return () => {
    mq.removeEventListener("change", onChange);
    window.removeEventListener("resize", onChange);
  };
};
// `?desktop=1` (set up in index.html) shows the desktop site on a phone, zoomed out, for checking it there.
const isPhone = () =>
  !document.documentElement.classList.contains("force-desktop") && window.matchMedia(PHONE_QUERY).matches;
/** true once the visitor has crossed the phone/desktop breakpoint: the swap shouldn't replay the splash */
let swapped = false;
let firstLayout: boolean | null = null;

export default function App() {
  const phone = useSyncExternalStore(subscribePhone, isPhone);
  if (firstLayout === null) firstLayout = phone;
  else if (phone !== firstLayout) swapped = true;
  if (isGridExport) return <GridExport />;
  const portal = window.location.pathname.match(/^\/(loop|admin)\/?$/)?.[1] as "loop" | "admin" | undefined;
  if (portal)
    return (
      <Suspense fallback={null}>
        <Portal side={portal} />
      </Suspense>
    );
  if (window.location.pathname === "/contact") return <ContactPage />;
  if (window.location.pathname === "/faq") return <FaqPage />;
  if (window.location.pathname === "/brand") return <BrandPage />;
  const detail = window.location.pathname.match(/^\/(work|services)\/([\w-]+)\/?$/);
  if (detail?.[1] === "work") return <CaseStudyPage slug={detail[2]!} />;
  if (detail?.[1] === "services") return <ServicePage slug={detail[2]!} />;
  // Phones get a clean, simple site: no canvases, sparkles, pixels or scroll-driven scenes.
  // Live: crossing the breakpoint swaps versions without a reload (keyed so each mounts fresh),
  // covered by a very short stitch loader instead of a black flash.
  return (
    <>
      {phone ? <MobileSite key="phone" /> : <Site key="desk" />}
      <SwapLoader phone={phone} />
    </>
  );
}

const SWAP_HOLD_MS = 520;
const SWAP_FADE_MS = 260;

/** A tiny loader that shows only while the site swaps between its phone and desktop versions. */
function SwapLoader({ phone }: { phone: boolean }) {
  const [state, setState] = useState<"off" | "on" | "out">("off");
  const last = useRef(phone);

  useLayoutEffect(() => {
    if (last.current === phone) return;
    last.current = phone;
    setState("on");
    const out = window.setTimeout(() => setState("out"), SWAP_HOLD_MS);
    const off = window.setTimeout(() => setState("off"), SWAP_HOLD_MS + SWAP_FADE_MS);
    return () => {
      window.clearTimeout(out);
      window.clearTimeout(off);
    };
  }, [phone]);

  if (state === "off") return null;
  return (
    <div className={`swap-loader${state === "out" ? " is-out" : ""}`} role="status" aria-label="Loading">
      <span className="swap-stitches" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

function Site() {
  const coarse = isCoarsePointer();
  const lite = useLite();
  const splash = !swapped && shouldPlayIntroSplash();

  useLayoutEffect(() => attachNavJumps(), []);

  useLayoutEffect(() => {
    document.documentElement.classList.add("is-site");
    history.scrollRestoration = "manual";
    if (coarse) document.documentElement.classList.add("is-coarse");
    if (splash) {
      document.documentElement.classList.add("is-intro-lock");
      window.scrollTo(0, 0);
    }

    const refresh = () => ScrollTrigger.refresh();
    let landedOnHash = false;
    // A reload or Back/Forward goes back to exactly where you were, even if a #section is still in the URL.
    const navType = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
    const saved = peekView();
    const returning =
      (navType === "reload" || navType === "back_forward") && saved?.path === window.location.pathname;
    const restore = () => {
      // Arriving fresh with a section in the URL (e.g. a nav link from /contact): land right on it.
      const hash = window.location.hash;
      const target = hash && hash !== "#top" && !returning ? document.querySelector(hash) : null;
      if (target) {
        refresh();
        if (!landedOnHash && document.readyState === "complete") {
          landedOnHash = true;
          jumpTo(target);
        }
        return;
      }
      if (swapped) {
        window.scrollTo(0, 0);
        refresh();
        return;
      }
      if (splash || shouldPlayIntroSplash()) {
        window.scrollTo(0, 0);
        refresh();
        return;
      }
      const view = peekView();
      if (!view) {
        refresh();
        return;
      }
      const y = Number.isFinite(view.y) ? view.y : 0;
      if (y < introHeight()) {
        window.scrollTo(0, 0);
        refresh();
        return;
      }
      window.scrollTo(0, y);
      refresh();
    };
    const frame = requestAnimationFrame(restore);
    window.addEventListener("load", restore);
    window.addEventListener("pageshow", restore);
    window.addEventListener("beforeunload", rememberView);
    window.addEventListener("pagehide", rememberView);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("load", restore);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("beforeunload", rememberView);
      window.removeEventListener("pagehide", rememberView);
      document.documentElement.classList.remove(
        "is-site",
        "is-coarse",
        "is-intro-lock",
        "is-intro-ready",
      );
    };
  }, [coarse, splash]);

  return (
    <>
      <Nav />
      <div className="stage">
        {/* touch screens (tablets) get no sparkle flood */}
        {!lite && !coarse && <ScrollGlow />}
        <div className="field-span">
          <div className="page-field" aria-hidden="true">
            <div className="page-field-sky" />
          </div>
          <Intro splash={splash} />
          <Hero />
        </div>
        <div className="sky-mirror" aria-hidden="true" />
        <SplitStory />
        <Marquee />
        <main className="paper-run">
          <Team />
          <Billboard />
          <Sheet />
        </main>
      </div>
      {/* lite keeps the stitch cursor but drops the wand trail behind it */}
      {!coarse && !lite && <WandLayer />}
      {!coarse && <CursorFx />}
    </>
  );
}
