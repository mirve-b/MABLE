import { useState, type FormEvent } from "react";
import type { AccessRequest, Plan, PortalApi } from "./api";
import { Tabs, isEmail } from "./ui";

/**
 * Everything we can do, in the order a brand gets built: who you are first, then what it looks like,
 * then where it lives, then how it gets out there. A project plan always follows this order.
 * `service` is the contract line it belongs to.
 */
export const CATALOG: readonly { group: string; service: string; items: readonly string[] }[] = [
  {
    group: "Design",
    service: "Design",
    items: ["Brand strategy", "Logo", "Wordmark", "Colours and type", "Brand guidelines", "Packaging", "Print and posters"],
  },
  {
    group: "Development",
    service: "Development",
    items: [
      "Wireframes",
      "Website design",
      "Website build",
      "Mobile app design",
      "Mobile app build",
      "Desktop app design",
      "Desktop app build",
      "Launch",
    ],
  },
  {
    group: "Content",
    service: "Content",
    items: ["Social media posts", "Content calendar", "Photo and video", "Brand campaign"],
  },
];

/** the contract lines */
export const SERVICES = ["Design", "Development", "Content"] as const;

const STEPS = ["Client", "Services", "Plan", "Invite"] as const;

/**
 * New client: set the whole project up first (who, what we're doing, the plan),
 * and only then send the invite. Their loop opens with everything already in place.
 */
export function NewClient({ api, prefill, onDone }: { api: PortalApi; prefill?: AccessRequest | null; onDone: (id?: string) => void }) {
  const [step, setStep] = useState(0);
  const [company, setCompany] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(prefill?.email ?? "");
  const [plan, setPlan] = useState<Plan>("project");
  const [services, setServices] = useState<string[]>([]);
  const [crossed, setCrossed] = useState<Set<string>>(new Set());
  const [custom, setCustom] = useState<string[]>([]);
  const [item, setItem] = useState("");
  const [signed, setSigned] = useState({ proposal: false, contract: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // everything under the chosen services, in brand order, then anything added by hand
  const listed = [...CATALOG.filter((g) => services.includes(g.service)).flatMap((g) => g.items), ...custom];
  const items = listed.filter((title) => !crossed.has(title));

  const toggleService = (service: string) => {
    setError("");
    setServices((list) => (list.includes(service) ? list.filter((s) => s !== service) : [...list, service]));
  };

  // × crosses an item out; tapping it again brings it back
  const cross = (title: string) =>
    setCrossed((set) => {
      const next = new Set(set);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });

  const addItem = () => {
    const title = item.trim();
    if (!title) return;
    if (!listed.includes(title)) setCustom((list) => [...list, title]);
    setCrossed((set) => {
      const next = new Set(set);
      next.delete(title);
      return next;
    });
    setItem("");
  };

  const check = (at: number) => {
    if (at === 0 && !company.trim()) return "Add the project name.";
    if (at === 0 && !isEmail(email)) return "Check the email.";
    if (at === 1 && !services.length) return "Pick at least one service.";
    if (at === 2 && !items.length) return "Add at least one item.";
    if (at === 3 && !(signed.proposal && signed.contract)) return "Both need to be signed first.";
    return "";
  };

  const next = (event?: FormEvent) => {
    event?.preventDefault();
    const problem = check(step);
    if (problem) return setError(problem);
    setError("");
    setStep(step + 1);
  };

  const send = async () => {
    const problem = check(3);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      const id = await api.invite({
        email,
        name,
        company,
        role: "client",
        plan,
        services,
        requestId: prefill?.id,
      });
      // the plan goes in straight after, in order
      for (const title of items) await api.addDeliverable(id, title, "next");
      onDone(id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <section className="pt-panel pt-setup">
      <ol className="pt-steps" aria-label="Steps">
        {STEPS.map((label, i) => (
          <li key={label} className={i === step ? "is-now" : i < step ? "is-done" : undefined}>
            <i>{i + 1}</i>
            {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <form className="pt-setup-body" onSubmit={next} noValidate>
          <input className="pt-field is-title" placeholder="Project name" autoFocus value={company} onChange={(e) => setCompany(e.target.value)} />
          <div className="pt-grid-2">
            <input className="pt-field" placeholder="Contact name" value={name} onChange={(e) => setName(e.target.value)} />
            <input className="pt-field" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button type="submit" hidden />
        </form>
      )}

      {step === 1 && (
        <div className="pt-setup-body">
          <p className="pt-kicker">Services in the contract</p>
          <div className="pt-ticks">
            {SERVICES.map((service) => {
              const on = services.includes(service);
              return (
                <button
                  key={service}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  className={on ? "pt-tick is-big is-on" : "pt-tick is-big"}
                  onClick={() => toggleService(service)}
                >
                  <i aria-hidden="true" />
                  {service}
                </button>
              );
            })}
          </div>
          <p className="pt-kicker">Plan</p>
          <Tabs
            label="Plan"
            value={plan}
            onChange={setPlan}
            options={[
              { id: "project", text: "Project" },
              { id: "ongoing", text: "Ongoing" },
            ]}
          />
        </div>
      )}

      {step === 2 && (
        <div className="pt-setup-body">
          <p className="pt-kicker">Project plan · {items.length} items</p>
          <ol className="pt-plan">
            {listed.map((title) => {
              const out = crossed.has(title);
              return (
                <li key={title} className={out ? "is-out" : undefined}>
                  <i>{out ? "—" : String(items.indexOf(title) + 1).padStart(2, "0")}</i>
                  <span>{title}</span>
                  <button type="button" className="pt-x" aria-label={out ? `Bring back ${title}` : `Cross out ${title}`} onClick={() => cross(title)}>
                    {out ? "↺" : "×"}
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="pt-work-add">
            <input
              className="pt-field"
              placeholder="Add an item"
              value={item}
              onChange={(e) => setItem(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addItem())}
            />
            <button type="button" className="pt-btn is-small is-ghost" onClick={addItem}>
              Add
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="pt-setup-body">
          <dl className="pt-summary">
            <div>
              <dt>Project</dt>
              <dd>{company}</dd>
            </div>
            <div>
              <dt>Contact</dt>
              <dd>
                {name && `${name} · `}
                {email}
              </dd>
            </div>
            <div>
              <dt>Services</dt>
              <dd>
                {services.join(" · ")} · {plan === "project" ? "Project" : "Ongoing"}
              </dd>
            </div>
            <div>
              <dt>Plan</dt>
              <dd>{items.length} items</dd>
            </div>
          </dl>
          <ul className="pt-checks">
            {(["proposal", "contract"] as const).map((key) => (
              <li key={key}>
                <label>
                  <input type="checkbox" checked={signed[key]} onChange={(e) => {
                      setError("");
                      setSigned((s) => ({ ...s, [key]: e.target.checked }));
                    }} />
                  <span>{key === "proposal" ? "Proposal signed" : "Contract signed"}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="pt-push-foot">
        <p className="pt-error" role="alert">
          {error}
        </p>
        <span className="pt-actions">
          <button type="button" className="pt-link is-quiet" onClick={() => (step ? (setError(""), setStep(step - 1)) : onDone())}>
            {step ? "Back" : "Cancel"}
          </button>
          {step < 3 ? (
            <button type="button" className="pt-btn is-small" onClick={() => next()}>
              Next <span aria-hidden="true">→</span>
            </button>
          ) : (
            <button type="button" className="pt-btn is-small" disabled={busy} onClick={() => void send()}>
              {busy ? "Sending…" : "Send invite"} <span aria-hidden="true">→</span>
            </button>
          )}
        </span>
      </div>
    </section>
  );
}
