import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { SERVICES } from "../content";
import { CursorFx } from "./CursorFx";
import { Nav } from "./Nav";
import { isCoarsePointer } from "../perf";
import "../contact.css";

const NEEDS = ["Design", "Development", "Content", "Not sure yet"] as const;
// each need lights up in its service colour from the home page; "not sure" stays soft white
const NEED_TONE: Record<string, string> = Object.fromEntries([
  ...SERVICES.map((s) => [s.title, s.tone]),
  ["Not sure yet", "#e9e3dc"],
]);

type Draft = {
  name: string;
  email: string;
  needs: string[];
  note: string;
};

const EMPTY: Draft = { name: "", email: "", needs: [], note: "" };

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function ContactPage() {
  const coarse = isCoarsePointer();
  const [draft, setDraft] = useState<Draft>(() => {
    const need = new URLSearchParams(window.location.search).get("need");
    return need && (NEEDS as readonly string[]).includes(need) ? { ...EMPTY, needs: [need] } : EMPTY;
  });
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useLayoutEffect(() => {
    document.documentElement.classList.add("is-contact");
    if (coarse) document.documentElement.classList.add("is-coarse");
    return () => {
      document.documentElement.classList.remove("is-contact", "is-coarse");
    };
  }, [coarse]);

  const [step, setStep] = useState(0);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const first = draft.name.trim().split(" ")[0];

  const set = (key: "name" | "email" | "note", value: string) => {
    setError("");
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const toggle = (need: string) => {
    setError("");
    setDraft((current) => ({
      ...current,
      needs: current.needs.includes(need)
        ? current.needs.filter((item) => item !== need)
        : [...current.needs, need],
    }));
  };

  const STEPS = [
    {
      q: <>First, what should we <em className="ct-script">call you?</em></>,
      check: () => (draft.name.trim() ? "" : "Just a first name is fine."),
    },
    {
      q: <>Nice to meet you, {first || "you"}. Where do we <em className="ct-script">write back?</em></>,
      check: () => (isEmail(draft.email) ? "" : "We need a real email to write back."),
    },
    {
      q: <>What can we <em className="ct-script">make</em> for you?</>,
      check: () => (draft.needs.length ? "" : "Pick one, or “Not sure yet”."),
    },
    {
      q: <>Tell us about the <em className="ct-script">idea.</em></>,
      check: () => (draft.note.trim() ? "" : "A line or two is plenty."),
    },
  ];
  const last = step === STEPS.length - 1;

  // put the cursor straight into each new question's box
  useEffect(() => {
    if (!sent) field.current?.focus({ preventScroll: true });
  }, [step, sent]);

  const next = (event: FormEvent) => {
    event.preventDefault();
    const problem = STEPS[step]!.check();
    if (problem) return setError(problem);
    setError("");
    if (last) setSent(true);
    else setStep(step + 1);
  };

  const back = () => {
    setError("");
    setStep(Math.max(0, step - 1));
  };

  return (
    <>
      <Nav />
      <main className="ct">
        <section className="ct-intro">
          <h1 className="ct-title">
            So… what’s
            <br />
            the big <em className="ct-script">idea?</em>
          </h1>
          <p className="ct-lede">
            A brand, a website, an app, or a strange little idea you’ve been sitting on. Four quick questions and
            we’ll take it from there.
          </p>
        </section>

        <section className="ct-panel" aria-live="polite">
          {sent ? (
            <div className="ct-done">
              <span className="ct-pixel is-big" aria-hidden="true" />
              <h2>Got it, {first}.</h2>
              <p>We’ll write back to {draft.email.trim()} soon.</p>
              <a className="ct-back" href="/">
                Back to Mable
              </a>
            </div>
          ) : (
            <form className="ct-form" onSubmit={next} noValidate>
              <div className="ct-progress" aria-hidden="true">
                <span>{String(step + 1).padStart(2, "0")} / {String(STEPS.length).padStart(2, "0")}</span>
                <i style={{ "--p": (step + 1) / STEPS.length } as CSSProperties} />
              </div>

              <div className="ct-step" key={step}>
                <label className="ct-q" htmlFor="ct-answer" id="ct-question">
                  {STEPS[step]!.q}
                </label>

                {step === 0 && (
                  <input
                    id="ct-answer"
                    ref={field}
                    className="ct-input"
                    name="name"
                    placeholder="Your name"
                    autoComplete="name"
                    value={draft.name}
                    onChange={(event) => set("name", event.target.value)}
                  />
                )}
                {step === 1 && (
                  <input
                    id="ct-answer"
                    ref={field}
                    className="ct-input"
                    name="email"
                    type="email"
                    inputMode="email"
                    placeholder="you@email.com"
                    autoComplete="email"
                    value={draft.email}
                    onChange={(event) => set("email", event.target.value)}
                  />
                )}
                {step === 2 && (
                  <div className="ct-chips" role="group" aria-labelledby="ct-question">
                    {NEEDS.map((need) => {
                      const on = draft.needs.includes(need);
                      return (
                        <button
                          key={need}
                          type="button"
                          className={on ? "ct-chip is-on" : "ct-chip"}
                          style={{ "--tone": NEED_TONE[need] } as CSSProperties}
                          aria-pressed={on}
                          onClick={() => toggle(need)}
                        >
                          <span className="ct-tick" aria-hidden="true" />
                          {need}
                        </button>
                      );
                    })}
                  </div>
                )}
                {step === 3 && (
                  <textarea
                    id="ct-answer"
                    ref={field}
                    className="ct-input is-area"
                    name="note"
                    rows={3}
                    value={draft.note}
                    placeholder="What are you making, when do you need it, anything we should know?"
                    onChange={(event) => set("note", event.target.value)}
                    onKeyDown={(event) => {
                      // Enter sends, Shift+Enter makes a new line
                      if (event.key === "Enter" && !event.shiftKey) next(event);
                    }}
                  />
                )}
              </div>

              <p className="ct-error" role="alert">
                {error}
              </p>

              <div className="ct-foot">
                {step > 0 ? (
                  <button className="ct-prev" type="button" onClick={back}>
                    <span aria-hidden="true">←</span> Back
                  </button>
                ) : (
                  <span />
                )}
                <button className="ct-send" type="submit">
                  {last ? "Send it" : "Next"}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </form>
          )}
        </section>
      </main>
      {!coarse && <CursorFx />}
    </>
  );
}
