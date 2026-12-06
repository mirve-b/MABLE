import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { rasterizePixelMask, watchPerformance } from "./perf";

history.scrollRestoration = "manual";
rasterizePixelMask();
watchPerformance();

const FIRST_VISIT = document.documentElement.classList.contains("is-first");
// first visit: the splash itself is the welcome, so don't hold it back; later visits show the loader a beat
const BOOT_MIN_MS = FIRST_VISIT ? 0 : 650;
const BOOT_MAX_MS = FIRST_VISIT ? 900 : 2200;

/**
 * Later visits start on the four-stitch loader from index.html (first visits skip it and get the splash).
 * The app mounts once the fonts are in (so nothing flashes in a fallback face), then the loader fades out
 * over the first frame, so intros still play from their first frame.
 */
async function boot() {
  const fonts = document.fonts?.ready ?? Promise.resolve();
  const waitAtLeast = new Promise((r) => setTimeout(r, Math.max(0, BOOT_MIN_MS - performance.now())));
  const giveUp = new Promise((r) => setTimeout(r, BOOT_MAX_MS));
  await Promise.race([Promise.all([fonts, waitAtLeast]), giveUp]);

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

  const loader = document.getElementById("boot");
  if (!loader) return;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      loader.classList.add("is-out");
      setTimeout(() => loader.remove(), 360);
    }),
  );
}

void boot();
