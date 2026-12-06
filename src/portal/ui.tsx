import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { Deliverable, PortalApi, Profile } from "./api";

export const isEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export const label = (p: Profile) => p.company || p.name || p.email;
const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
});
export const when = (iso: string | Date) =>
  day.format(typeof iso === "string" ? new Date(iso) : iso);

export const TONE: Record<string, string> = {
  Request: "#f7c4d8",
  Update: "#c9c1c4",
  Kickoff: "#e9e3dc",
  Design: "#f7c4d8",
  Build: "#a3b8c8",
  Review: "#f1c9da",
  Launch: "#f7c4d8",
};

export function Stage({ stage }: { stage: string }) {
  return (
    <span
      className="pt-stage"
      style={{ "--tone": TONE[stage] ?? "#c9c1c4" } as CSSProperties}
    >
      {stage}
    </span>
  );
}

/** "5 of 8 done" with a bar. */
export function Progress({ work }: { work: Deliverable[] }) {
  if (!work.length) return null;
  const done = work.filter((d) => d.status === "done").length;
  return (
    <div className="pt-progress">
      <div className="pt-progress-top">
        <span>
          <b>{done}</b> of {work.length} done
        </span>
        <span>{Math.round((done / work.length) * 100)}%</span>
      </div>
      <i
        style={{ "--p": done / work.length } as CSSProperties}
        aria-hidden="true"
      />
    </div>
  );
}

/** The pixel square: status, unread, live. */
export function Sq({
  tone = "ivory",
  live = false,
}: {
  tone?: "ivory" | "pink" | "dusk" | "mute";
  live?: boolean;
}) {
  return (
    <i
      className={`pt-sq is-${tone}${live ? " is-live" : ""}`}
      aria-hidden="true"
    />
  );
}

/** MABLE's pixel mark. */
export function Pixel({ className = "" }: { className?: string }) {
  return <i className={`pt-pix ${className}`} aria-hidden="true" />;
}

/** Three squares stepping in turn. */
export function Loader() {
  return (
    <span className="pt-loader" role="status" aria-label="Loading">
      <i />
      <i />
      <i />
    </span>
  );
}

/** Segmented control (pill), or with `bar` the tab bar over a work space. The marker slides to the active tab. */
export function Tabs<T extends string>({
  value,
  options,
  onChange,
  label: aria,
  bar = false,
}: {
  value: T;
  options: readonly { id: T; text: string; count?: number }[];
  onChange: (id: T) => void;
  label: string;
  bar?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [marker, setMarker] = useState<{ x: number; w: number } | null>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>("[aria-selected=true]");
      if (!on) return;
      setMarker({ x: on.offsetLeft, w: on.offsetWidth });
      // a tab bar wider than the screen scrolls the open tab into view
      if (bar) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(el);
    return () => watch.disconnect();
  }, [value, options.length, bar]);

  return (
    <div
      ref={root}
      className={`${bar ? "pt-bar" : "pt-tabs"}${marker ? " is-placed" : ""}`}
      role="tablist"
      aria-label={aria}
      style={
        marker
          ? ({
              "--x": `${marker.x}px`,
              "--w": `${marker.w}px`,
            } as CSSProperties)
          : undefined
      }
    >
      <span className="pt-marker" aria-hidden="true" />
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          className={value === o.id ? "is-on" : undefined}
          onClick={() => onChange(o.id)}
        >
          {o.text}
          {!!o.count && <span className="pt-badge">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Runs a load now and again whenever anything changes (live). */
export function useLive<T>(
  api: PortalApi,
  load: () => Promise<T>,
  deps: unknown[],
): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    let on = true;
    const run = () =>
      load().then(
        (v) => on && setValue(v),
        () => {},
      );
    void run();
    const stop = api.watch(() => void run());
    return () => {
      on = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ...deps]);
  return value;
}
