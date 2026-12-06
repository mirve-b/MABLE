import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";
import { Admin } from "./Admin";
import {
  DEMO_ADMIN,
  DEMO_CLIENT,
  DEMO_TEAMMATE,
  NOT_LISTED,
  api,
  canSee,
  type PortalApi,
  type Profile,
} from "./api";
import { Loop } from "./Loop";
import { Loader, isEmail } from "./ui";
import "./portal.css";

type Side = "loop" | "admin";
type Auth =
  | { status: "loading" }
  | { status: "out"; note?: string }
  | { status: "in"; me: Profile };

/** /loop (clients) and /admin (studio): one shell, two sides. */
export default function Portal({ side }: { side: Side }) {
  const [auth, setAuth] = useState<Auth>({ status: "loading" });

  useLayoutEffect(() => {
    const before = document.title;
    document.title = side === "admin" ? "Admin · MABLE." : "Loop · MABLE.";
    document.documentElement.classList.add("is-portal");
    return () => {
      document.title = before;
      document.documentElement.classList.remove("is-portal");
    };
  }, [side]);

  const load = useCallback(async () => {
    if (!api) return;
    try {
      if (!(await api.session())) return setAuth({ status: "out" });
      const me = await api.me();
      setAuth(
        me
          ? { status: "in", me }
          : { status: "out", note: "Account not found." },
      );
    } catch {
      setAuth({ status: "out", note: "Couldn't connect. Try again." });
    }
  }, []);

  useEffect(() => {
    if (!api) return;
    void load();
    // auth changes, plus profile changes (e.g. a project marked complete) while the page is open
    const stopAuth = api.onAuth(() => void load());
    const stopData = api.watch(() => void load());
    return () => {
      stopAuth();
      stopData();
    };
  }, [load]);

  if (!api) return <NotConnected />;
  const portal = api;
  const me = auth.status === "in" ? auth.me : null;

  let body: ReactElement;
  if (auth.status === "loading") body = <Loader />;
  else if (!me)
    body = (
      <SignIn
        api={portal}
        side={side}
        note={auth.status === "out" ? auth.note : undefined}
      />
    );
  else if (side === "admin")
    body =
      me.role === "admin" ? (
        <Admin api={portal} me={me} />
      ) : (
        <Elsewhere to="loop" />
      );
  else if (me.role === "admin") body = <Elsewhere to="admin" />;
  else if (!canSee(me)) body = <Closed />;
  else body = <Loop api={portal} me={me} />;

  // signed in at /admin: the app takes the whole window (its own sidebar, no header)
  const app = body.type === Admin;

  return (
    <div className={`pt is-${side}${app ? " is-app" : ""}`}>
      {portal.demo && (
        <p className="pt-demo">
          Demo · <b>{side === "admin" ? DEMO_ADMIN : DEMO_CLIENT}</b>
          {side === "admin" && (
            <>
              {" "}
              (owner) or <b>{DEMO_TEAMMATE}</b>
            </>
          )}{" "}
          · any 6-digit code
        </p>
      )}
      {!app && (
        <header className="pt-head">
          <a className="pt-mark" href="/" aria-label="MABLE home">
            <span className="pt-wordmark" aria-hidden="true" />
          </a>
          <span className="pt-side">{side}</span>
          {me && (
            <div className="pt-who">
              <span>{me.email}</span>
              <button
                type="button"
                className="pt-link"
                onClick={() => void portal.signOut()}
              >
                Sign out
              </button>
            </div>
          )}
        </header>
      )}

      <main
        className={`pt-main${body.type === Loop ? " is-loop" : app ? " is-app" : ""}`}
      >
        {body}
      </main>
    </div>
  );
}

/* ---------- signed out ---------- */

function SignIn({
  api,
  side,
  note,
}: {
  api: PortalApi;
  side: Side;
  note?: string;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [state, setState] = useState<"email" | "code" | "unknown" | "asked">(
    "email",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(note ?? "");
  const address = email.trim().toLowerCase();

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      const message = (e as Error).message;
      if (message === NOT_LISTED && side === "loop") setState("unknown");
      else setError(message === NOT_LISTED ? "Not on the team." : message);
    } finally {
      setBusy(false);
    }
  };

  const start = (event: FormEvent) => {
    event.preventDefault();
    if (!isEmail(email)) return setError("Check the email.");
    void run(async () => {
      await api.sendCode(address);
      setCode("");
      setState("code");
    });
  };

  const finish = (value: string) => {
    if (value.length !== 6) return;
    void run(() => api.verifyCode(address, value));
  };

  const title =
    side === "admin" ? (
      <>
        Studio <em className="pt-script">side.</em>
      </>
    ) : (
      <>
        Your <em className="pt-script">loop.</em>
      </>
    );

  if (state === "asked")
    return (
      <section className="pt-gate">
        <span className="pt-pixel" aria-hidden="true" />
        <h1 className="pt-title">
          <em className="pt-script">Asked.</em>
        </h1>
        <p className="pt-lede">We'll email you when you're in.</p>
      </section>
    );

  if (state === "unknown")
    return (
      <section className="pt-gate">
        <h1 className="pt-title">
          Not on the <em className="pt-script">list.</em>
        </h1>
        <p className="pt-lede">{address} doesn't have a loop yet.</p>
        <div className="pt-gate-actions">
          <button
            type="button"
            className="pt-btn"
            disabled={busy}
            onClick={() =>
              void run(
                async () => (
                  await api.requestAccess(address),
                  setState("asked")
                ),
              )
            }
          >
            Ask for access <span aria-hidden="true">→</span>
          </button>
          <button
            type="button"
            className="pt-link is-quiet"
            onClick={() => setState("email")}
          >
            Try another email
          </button>
        </div>
        {error && (
          <p className="pt-error" role="alert">
            {error}
          </p>
        )}
      </section>
    );

  if (state === "code")
    return (
      <section className="pt-gate">
        <h1 className="pt-title">{title}</h1>
        <p className="pt-lede">Code sent to {address}.</p>
        <form
          className="pt-signin"
          onSubmit={(e) => (e.preventDefault(), finish(code))}
          noValidate
        >
          <input
            className="pt-input pt-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            aria-label="6-digit code"
            autoFocus
            value={code}
            onChange={(e) => {
              const value = e.target.value.replace(/\D/g, "").slice(0, 6);
              setCode(value);
              setError("");
              finish(value);
            }}
          />
          <button
            className="pt-btn"
            type="submit"
            disabled={busy || code.length !== 6}
          >
            {busy ? "Checking…" : "Log in"} <span aria-hidden="true">→</span>
          </button>
        </form>
        <p className="pt-error" role="alert">
          {error}
        </p>
        <div className="pt-gate-actions is-tight">
          <button
            type="button"
            className="pt-link is-quiet"
            onClick={() => void run(() => api.sendCode(address))}
          >
            New code
          </button>
          <button
            type="button"
            className="pt-link is-quiet"
            onClick={() => setState("email")}
          >
            Different email
          </button>
        </div>
      </section>
    );

  return (
    <section className="pt-gate">
      <h1 className="pt-title">{title}</h1>
      <form className="pt-signin" onSubmit={start} noValidate>
        <input
          className="pt-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@email.com"
          aria-label="Your email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
        />
        <button className="pt-btn" type="submit" disabled={busy}>
          {busy ? "…" : "Log in"} <span aria-hidden="true">→</span>
        </button>
      </form>
      <p className="pt-error" role="alert">
        {error}
      </p>
    </section>
  );
}

function Elsewhere({ to }: { to: Side }) {
  return (
    <section className="pt-gate">
      <h1 className="pt-title">
        Wrong <em className="pt-script">door.</em>
      </h1>
      <a className="pt-btn" href={`/${to}`}>
        Go to /{to} <span aria-hidden="true">→</span>
      </a>
    </section>
  );
}

function Closed() {
  return (
    <section className="pt-gate">
      <h1 className="pt-title">
        That's a <em className="pt-script">wrap.</em>
      </h1>
      <p className="pt-lede">
        This project is closed. Thanks for working with us.
      </p>
      <a className="pt-btn" href="/contact">
        Start something new <span aria-hidden="true">→</span>
      </a>
    </section>
  );
}

function NotConnected() {
  return (
    <div className="pt">
      <main className="pt-main">
        <section className="pt-gate">
          <h1 className="pt-title">
            Back <em className="pt-script">soon.</em>
          </h1>
          <a className="pt-link" href="/">
            Back to MABLE
          </a>
        </section>
      </main>
    </div>
  );
}
