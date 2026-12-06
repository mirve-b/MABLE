const KEY = "mable:view";

type View = {
  y: number;
  hash: string;
  path: string;
};

export function rememberView() {
  sessionStorage.setItem(
    KEY,
    JSON.stringify({
      y: window.scrollY,
      hash: window.location.hash,
      path: window.location.pathname,
    } satisfies View),
  );
}

export function peekView(): View | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as View;
  } catch {
    return null;
  }
}

function isIntroHash(hash: string) {
  return !hash || hash === "#" || hash === "#top";
}

export function introHeight() {
  return Math.max(window.innerHeight, document.documentElement.clientHeight || 0, 1);
}

/** The MABLE splash plays once: on the very first visit to the home page (flagged in index.html). */
export function shouldPlayIntroSplash() {
  return document.documentElement.classList.contains("is-first") && isIntroHash(window.location.hash);
}

