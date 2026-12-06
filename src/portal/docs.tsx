import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  invoiceTotal,
  subtotal,
  taxOf,
  type Answers,
  type Billing,
  type Invoice,
  type InvoiceDraft,
  type InvoiceStatus,
  type LineItem,
  type PortalApi,
  type Profile,
  type QType,
  type Question,
  type Questionnaire,
} from "./api";
import { DEFAULT_BILLING, MASTER } from "./master";
import { Tabs, label, useLive, when } from "./ui";

export const money = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(
      amount,
    );
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
};

// date-only values ("2026-11-30") are read as local dates, so they never shift a day
const asDate = (value: string) =>
  new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
const longDate = (value: string) =>
  asDate(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
const localDay = (d: Date) => d.toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

/* ---------- printing (Download PDF = the browser's Save as PDF) ---------- */

/** Renders `sheet` off-screen and opens the print dialog; "Save as PDF" there gives the PDF. */
export function usePrint() {
  const [sheet, setSheet] = useState<ReactNode>(null);
  useEffect(() => {
    if (!sheet) return;
    const done = () => setSheet(null);
    window.addEventListener("afterprint", done, { once: true });
    const id = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("afterprint", done);
    };
  }, [sheet]);
  const node = sheet
    ? createPortal(<div className="pt-print">{sheet}</div>, document.body)
    : null;
  return [node, setSheet] as const;
}

/* ---------- invoice sheet (screen + print) ---------- */

export function InvoiceSheet({
  invoice,
  billing,
  client,
}: {
  invoice: Invoice;
  billing: Billing;
  client: Profile;
}) {
  const sub = subtotal(invoice.items);
  const tax = taxOf(invoice.items, invoice.tax_rate);
  const bank = billing.payment
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const at = line.indexOf(":");
      return at > 0
        ? [line.slice(0, at).trim(), line.slice(at + 1).trim()]
        : ["", line];
    });
  const billTo = (invoice.bill_to || label(client)).split("\n").filter(Boolean);

  return (
    <article className="pt-sheet">
      <header className="pt-inv-top">
        <span
          className="pt-inv-mark"
          role="img"
          aria-label={billing.studio || "MABLE"}
        />
        <h1 className="pt-inv-word">Invoice</h1>
      </header>

      <div className="pt-inv-parties">
        <div>
          {billing.email && <p>{billing.email}</p>}
          {billing.phone && <p>{billing.phone}</p>}
          {billing.address.split("\n").map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
        <div>
          {billTo.map((line, i) => (
            <p key={i} className={i === 0 ? "is-strong" : undefined}>
              {line}
            </p>
          ))}
          <p>{client.email}</p>
        </div>
        <div className="pt-inv-no">
          <p className="is-strong">#{invoice.number}</p>
          <p>{longDate(invoice.issued_on)}</p>
        </div>
      </div>

      <h2 className="pt-inv-h">Description</h2>
      <ul className="pt-inv-items">
        {invoice.items.map((item, i) => (
          <li key={i}>
            <span>
              {item.description}
              {Number(item.qty) !== 1 && (
                <em>
                  {" "}
                  {item.qty} × {money(Number(item.price), invoice.currency)}
                </em>
              )}
            </span>
            <span>
              {money(Number(item.qty) * Number(item.price), invoice.currency)}
            </span>
          </li>
        ))}
      </ul>

      <dl className="pt-inv-sum">
        <div>
          <dt>Subtotal</dt>
          <dd>{money(sub, invoice.currency)}</dd>
        </div>
        {Number(invoice.tax_rate) > 0 && (
          <div>
            <dt>Tax ({invoice.tax_rate}%)</dt>
            <dd>{money(tax, invoice.currency)}</dd>
          </div>
        )}
        <div className="is-total">
          <dt>Total</dt>
          <dd>{money(sub + tax, invoice.currency)}</dd>
        </div>
        {invoice.due_on && (
          <div className="is-due">
            <dt>Due date</dt>
            <dd>{longDate(invoice.due_on)}</dd>
          </div>
        )}
        {invoice.status === "paid" && (
          <div className="is-paid">
            <dt>Paid</dt>
            <dd>{invoice.paid_at ? longDate(invoice.paid_at) : "Yes"}</dd>
          </div>
        )}
      </dl>

      <footer className="pt-inv-foot">
        <div>
          <h2 className="pt-inv-h is-small">Bank details</h2>
          {bank.length ? (
            <dl className="pt-inv-bank">
              {bank.map(([k, v], i) => (
                <div key={i}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="pt-inv-muted">On request.</p>
          )}
        </div>
        <div>
          <h2 className="pt-inv-h is-small">Terms</h2>
          <p className="pt-inv-muted">{billing.terms}</p>
          {invoice.notes && (
            <p className="pt-inv-muted pt-inv-notes">{invoice.notes}</p>
          )}
        </div>
      </footer>
    </article>
  );
}

const STATUS_TEXT: Record<InvoiceStatus, string> = {
  unpaid: "Unpaid",
  paid: "Paid",
  void: "Void",
};

/** Client: their invoices, open one to view / download. */
export function ClientInvoices({
  api,
  me,
  invoices,
}: {
  api: PortalApi;
  me: Profile;
  invoices: Invoice[];
}) {
  const billing = useLive(api, () => api.billing(), []);
  const [open, setOpen] = useState<string | null>(null);
  const [printNode, print] = usePrint();
  const invoice = invoices.find((i) => i.id === open);

  if (invoice && billing)
    return (
      <div className="pt-doc">
        <div className="pt-doc-bar">
          <button
            type="button"
            className="pt-link is-quiet"
            onClick={() => setOpen(null)}
          >
            ← Invoices
          </button>
          <button
            type="button"
            className="pt-btn is-small"
            onClick={() =>
              print(
                <InvoiceSheet
                  invoice={invoice}
                  billing={billing}
                  client={me}
                />,
              )
            }
          >
            Download PDF
          </button>
        </div>
        <InvoiceSheet invoice={invoice} billing={billing} client={me} />
        {printNode}
      </div>
    );

  return (
    <ul className="pt-rows">
      {invoices.map((i) => (
        <li key={i.id}>
          <button type="button" onClick={() => setOpen(i.id)}>
            <b>{i.number}</b>
            <span className="pt-status">{when(asDate(i.issued_on))}</span>
            <span>{money(invoiceTotal(i.items, i.tax_rate), i.currency)}</span>
            <span className={`pt-pill is-${i.status}`}>
              {STATUS_TEXT[i.status]}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Admin: a client's invoices + a new-invoice form. */
export function AdminInvoices({
  api,
  client,
}: {
  api: PortalApi;
  client: Profile;
}) {
  const invoices =
    useLive(api, () => api.invoicesFor(client.id), [client.id]) ?? [];
  const billing = useLive(api, () => api.billing(), []);
  const [creating, setCreating] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [printNode, print] = usePrint();
  const viewing = invoices.find((i) => i.id === view);

  if (creating && billing)
    return (
      <InvoiceForm
        api={api}
        client={client}
        billing={billing}
        onDone={() => setCreating(false)}
      />
    );

  if (viewing && billing)
    return (
      <div className="pt-doc">
        <div className="pt-doc-bar">
          <button
            type="button"
            className="pt-link is-quiet"
            onClick={() => setView(null)}
          >
            ← Invoices
          </button>
          <button
            type="button"
            className="pt-btn is-small"
            onClick={() =>
              print(
                <InvoiceSheet
                  invoice={viewing}
                  billing={billing}
                  client={client}
                />,
              )
            }
          >
            Download PDF
          </button>
        </div>
        <InvoiceSheet invoice={viewing} billing={billing} client={client} />
        {printNode}
      </div>
    );

  return (
    <section className="pt-stack">
      <button
        type="button"
        className="pt-btn is-small is-ghost pt-add"
        onClick={() => setCreating(true)}
      >
        + New invoice
      </button>
      {error && (
        <p className="pt-error" role="alert">
          {error}
        </p>
      )}
      {invoices.length === 0 ? (
        <p className="pt-quiet">No invoices yet.</p>
      ) : (
        <ul className="pt-rows is-admin">
          {invoices.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => setView(i.id)}>
                <b>{i.number}</b>
                <span className="pt-status">{when(asDate(i.issued_on))}</span>
                <span>
                  {money(invoiceTotal(i.items, i.tax_rate), i.currency)}
                </span>
              </button>
              <span
                className="pt-seg"
                role="radiogroup"
                aria-label={`${i.number} status`}
              >
                {(["unpaid", "paid", "void"] as InvoiceStatus[]).map(
                  (status) => (
                    <button
                      key={status}
                      type="button"
                      role="radio"
                      aria-checked={i.status === status}
                      className={
                        i.status === status
                          ? `is-on is-${status === "paid" ? "done" : status === "unpaid" ? "doing" : "next"}`
                          : undefined
                      }
                      onClick={() =>
                        i.status !== status &&
                        api
                          .setInvoiceStatus(i.id, status)
                          .catch((e: Error) => setError(e.message))
                      }
                    >
                      {STATUS_TEXT[status]}
                    </button>
                  ),
                )}
              </span>
              <button
                type="button"
                className="pt-x"
                aria-label={`Delete ${i.number}`}
                onClick={() =>
                  window.confirm(
                    `Delete ${i.number}? Use Void to keep a record instead.`,
                  ) &&
                  api
                    .removeInvoice(i.id)
                    .catch((e: Error) => setError(e.message))
                }
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const addDays = (date: string, days: number) => {
  const d = asDate(date);
  d.setDate(d.getDate() + days);
  return localDay(d);
};

function InvoiceForm({
  api,
  client,
  billing,
  onDone,
}: {
  api: PortalApi;
  client: Profile;
  billing: Billing;
  onDone: () => void;
}) {
  const today = localDay(new Date());
  const [draft, setDraft] = useState<InvoiceDraft>({
    client_id: client.id,
    number: "",
    issued_on: today,
    due_on: addDays(today, billing.terms_days || 14),
    currency: billing.currency || "USD",
    items: [{ description: "", qty: 1, price: 0 }],
    tax_rate: billing.tax_rate || 0,
    bill_to: label(client),
    notes: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.nextInvoiceNumber().then(
      (number) => setDraft((d) => (d.number ? d : { ...d, number })),
      () => {},
    );
  }, [api]);

  // the project's plan goes straight onto the invoice: everything not already billed on an earlier one
  useEffect(() => {
    Promise.all([
      api.deliverablesFor(client.id),
      api.invoicesFor(client.id),
    ]).then(
      ([work, invoices]) => {
        const billed = new Set(
          invoices
            .filter((i) => i.status !== "void")
            .flatMap((i) =>
              i.items.map((item) => item.description.trim().toLowerCase()),
            ),
        );
        const lines = work
          .filter((d) => !billed.has(d.title.trim().toLowerCase()))
          .map((d) => ({ description: d.title, qty: 1, price: 0 }));
        if (!lines.length) return;
        // only fill an untouched form
        setDraft((d) =>
          d.items.length === 1 && !d.items[0]!.description
            ? { ...d, items: lines }
            : d,
        );
      },
      () => {},
    );
  }, [api, client.id]);

  const set = <K extends keyof InvoiceDraft>(
    key: K,
    value: InvoiceDraft[K],
  ) => {
    setError("");
    setDraft((d) => ({ ...d, [key]: value }));
  };
  const setItem = (index: number, change: Partial<LineItem>) =>
    set(
      "items",
      draft.items.map((item, i) =>
        i === index ? { ...item, ...change } : item,
      ),
    );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const items = draft.items.filter((i) => i.description.trim());
    if (!draft.number.trim()) return setError("Add a number.");
    if (!items.length) return setError("Add at least one item.");
    setBusy(true);
    try {
      const { error: mailError } = await api.createInvoice({
        ...draft,
        items,
        currency: draft.currency.toUpperCase(),
      });
      if (mailError) window.alert(`Saved. Email failed: ${mailError}`);
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="pt-panel pt-invoice-form" onSubmit={submit} noValidate>
      <p className="pt-kicker">New invoice · {label(client)}</p>
      <div className="pt-grid-4">
        <label>
          <span>Number</span>
          <input
            className="pt-field"
            value={draft.number}
            onChange={(e) => set("number", e.target.value)}
          />
        </label>
        <label>
          <span>Issued</span>
          <input
            className="pt-field"
            type="date"
            value={draft.issued_on}
            onChange={(e) => set("issued_on", e.target.value)}
          />
        </label>
        <label>
          <span>Due</span>
          <input
            className="pt-field"
            type="date"
            value={draft.due_on ?? ""}
            onChange={(e) => set("due_on", e.target.value || null)}
          />
        </label>
        <label>
          <span>Currency</span>
          <input
            className="pt-field"
            maxLength={3}
            value={draft.currency}
            onChange={(e) => set("currency", e.target.value.toUpperCase())}
          />
        </label>
      </div>

      <div className="pt-grid-2">
        <label>
          <span>Bill to</span>
          <textarea
            className="pt-field"
            rows={2}
            value={draft.bill_to}
            onChange={(e) => set("bill_to", e.target.value)}
          />
        </label>
        <label>
          <span>Tax %</span>
          <input
            className="pt-field"
            type="number"
            min="0"
            max="100"
            step="0.1"
            value={draft.tax_rate}
            onChange={(e) => set("tax_rate", Number(e.target.value))}
          />
        </label>
      </div>

      <div className="pt-lines">
        {draft.items.map((item, i) => (
          <div key={i} className="pt-line">
            <input
              className="pt-field"
              placeholder="Item"
              aria-label="Item"
              value={item.description}
              onChange={(e) => setItem(i, { description: e.target.value })}
            />
            <input
              className="pt-field"
              type="number"
              min="0"
              step="1"
              aria-label="Qty"
              value={item.qty}
              onChange={(e) => setItem(i, { qty: Number(e.target.value) })}
            />
            <input
              className="pt-field"
              type="number"
              min="0"
              step="0.01"
              aria-label="Price"
              value={item.price}
              onChange={(e) => setItem(i, { price: Number(e.target.value) })}
            />
            <span className="pt-line-amount">
              {money(item.qty * item.price, draft.currency || "USD")}
            </span>
            <button
              type="button"
              className="pt-x"
              aria-label="Remove line"
              onClick={() =>
                set(
                  "items",
                  draft.items.filter((_, j) => j !== i),
                )
              }
            >
              ×
            </button>
          </div>
        ))}
        <button
          type="button"
          className="pt-link"
          onClick={() =>
            set("items", [
              ...draft.items,
              { description: "", qty: 1, price: 0 },
            ])
          }
        >
          + Line
        </button>
      </div>

      <textarea
        className="pt-field"
        rows={2}
        placeholder="Notes (optional)"
        value={draft.notes}
        onChange={(e) => set("notes", e.target.value)}
      />

      <div className="pt-push-foot">
        <p className="pt-total">
          Total{" "}
          <b>
            {money(
              invoiceTotal(draft.items, draft.tax_rate),
              draft.currency || "USD",
            )}
          </b>
        </p>
        <span className="pt-actions">
          <button type="button" className="pt-link is-quiet" onClick={onDone}>
            Cancel
          </button>
          <button className="pt-btn" type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send invoice"}{" "}
            <span aria-hidden="true">→</span>
          </button>
        </span>
      </div>
      {error && (
        <p className="pt-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

/** Admin → Settings: the studio details printed on invoices. */
export function BillingForm({ api }: { api: PortalApi }) {
  const saved = useLive(api, () => api.billing(), []);
  const [form, setForm] = useState<Billing | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (saved && !form) setForm({ ...DEFAULT_BILLING, ...saved });
  }, [saved, form]);
  if (!form) return null;
  const set = <K extends keyof Billing>(key: K, value: Billing[K]) => {
    setNote("");
    setForm((f) => (f ? { ...f, [key]: value } : f));
  };

  return (
    <form
      className="pt-panel pt-billing"
      onSubmit={(e) => {
        e.preventDefault();
        api.saveBilling(form).then(
          () => setNote("Saved."),
          (err: Error) => setNote(err.message),
        );
      }}
    >
      <input
        className="pt-field"
        placeholder="Studio name"
        value={form.studio}
        onChange={(e) => set("studio", e.target.value)}
      />
      <div className="pt-grid-2">
        <input
          className="pt-field"
          placeholder="Email"
          value={form.email}
          onChange={(e) => set("email", e.target.value)}
        />
        <input
          className="pt-field"
          placeholder="Phone"
          value={form.phone}
          onChange={(e) => set("phone", e.target.value)}
        />
      </div>
      <textarea
        className="pt-field"
        rows={2}
        placeholder="Address"
        value={form.address}
        onChange={(e) => set("address", e.target.value)}
      />
      <textarea
        className="pt-field"
        rows={4}
        placeholder={"Bank details, one per line\nBank: …\nIBAN: …\nSWIFT: …"}
        value={form.payment}
        onChange={(e) => set("payment", e.target.value)}
      />
      <textarea
        className="pt-field"
        rows={3}
        placeholder="Terms"
        value={form.terms}
        onChange={(e) => set("terms", e.target.value)}
      />
      <div className="pt-grid-2 is-3">
        <label>
          <span>Tax %</span>
          <input
            className="pt-field"
            type="number"
            min="0"
            max="100"
            step="0.1"
            value={form.tax_rate}
            onChange={(e) => set("tax_rate", Number(e.target.value))}
          />
        </label>
        <label>
          <span>Currency</span>
          <input
            className="pt-field"
            maxLength={3}
            value={form.currency}
            onChange={(e) => set("currency", e.target.value.toUpperCase())}
          />
        </label>
        <label>
          <span>Due after (days)</span>
          <input
            className="pt-field"
            type="number"
            min="0"
            value={form.terms_days}
            onChange={(e) => set("terms_days", Number(e.target.value))}
          />
        </label>
      </div>
      <div className="pt-push-foot">
        <p className="pt-ok" role="status">
          {note}
        </p>
        <button className="pt-btn is-small" type="submit">
          Save
        </button>
      </div>
    </form>
  );
}

/* ---------- questionnaires ---------- */

/** Client: fill it in once. After sending, it's gone from their side. */
export function QuestionnaireForm({
  api,
  questionnaire,
  onClose,
}: {
  api: PortalApi;
  questionnaire: Questionnaire;
  onClose: (sent: boolean) => void;
}) {
  const [answers, setAnswers] = useState<Answers>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const empty = questionnaire.questions.filter((q) => {
      const a = answers[q.id];
      return !a || (Array.isArray(a) ? !a.length : !a.trim());
    }).length;
    const sure = window.confirm(
      `${empty ? `${empty} left blank. ` : ""}Send it? You won't be able to change it after.`,
    );
    if (!sure) return;
    setBusy(true);
    try {
      await api.submitQuestionnaire(questionnaire.id, answers);
      onClose(true);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="pt-quest" onSubmit={submit} noValidate>
      <div className="pt-doc-bar">
        <button
          type="button"
          className="pt-link is-quiet"
          onClick={() => onClose(false)}
        >
          ← Inbox
        </button>
      </div>
      <h2 className="pt-title is-small">{questionnaire.title}</h2>
      <ol className="pt-questions">
        {questionnaire.questions.map((q, n) => (
          <li key={q.id}>
            <span className="pt-q-text">
              <i>{String(n + 1).padStart(2, "0")}</i>
              {q.text}
            </span>
            {q.type === "choice" ? (
              <div className="pt-kinds">
                {(q.options ?? []).map((option) => {
                  const picked = (answers[q.id] as string[] | undefined) ?? [];
                  const on = picked.includes(option);
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={on}
                      className={on ? "pt-kind is-on" : "pt-kind"}
                      onClick={() =>
                        setAnswers((a) => ({
                          ...a,
                          [q.id]: on
                            ? picked.filter((p) => p !== option)
                            : [...picked, option],
                        }))
                      }
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            ) : q.type === "long" ? (
              <textarea
                className="pt-field"
                rows={3}
                value={(answers[q.id] as string) ?? ""}
                onChange={(e) =>
                  setAnswers((a) => ({ ...a, [q.id]: e.target.value }))
                }
              />
            ) : (
              <input
                className="pt-field"
                value={(answers[q.id] as string) ?? ""}
                onChange={(e) =>
                  setAnswers((a) => ({ ...a, [q.id]: e.target.value }))
                }
              />
            )}
          </li>
        ))}
      </ol>
      <div className="pt-push-foot">
        <p className="pt-error" role="alert">
          {error}
        </p>
        <button className="pt-btn" type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send"} <span aria-hidden="true">→</span>
        </button>
      </div>
    </form>
  );
}

export function AnswersSheet({
  questionnaire,
  client,
}: {
  questionnaire: Questionnaire;
  client: Profile;
}) {
  return (
    <article className="pt-sheet">
      <header className="pt-sheet-head">
        <div>
          <p className="pt-sheet-brand">{label(client)}</p>
          <p className="pt-sheet-small">{questionnaire.title}</p>
        </div>
        {questionnaire.submitted_at && (
          <p className="pt-sheet-small">
            Answered {longDate(questionnaire.submitted_at)}
          </p>
        )}
      </header>
      <ol className="pt-sheet-answers">
        {questionnaire.questions.map((q) => {
          const a = questionnaire.answers?.[q.id];
          const text = Array.isArray(a) ? a.join(", ") : a;
          return (
            <li key={q.id}>
              <p className="pt-sheet-label">{q.text}</p>
              <p>{text?.trim() ? text : "—"}</p>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

const uid = () => Math.random().toString(36).slice(2, 9);

/** Admin: build from the master (switch questions off, add your own), send; read answers. */
export function AdminQuestionnaires({
  api,
  client,
}: {
  api: PortalApi;
  client: Profile;
}) {
  const list =
    useLive(api, () => api.questionnairesFor(client.id), [client.id]) ?? [];
  const [building, setBuilding] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const [printNode, print] = usePrint();
  const viewing = list.find((q) => q.id === view);

  if (building)
    return (
      <QuestionnaireBuilder
        api={api}
        client={client}
        onDone={() => setBuilding(false)}
      />
    );

  if (viewing)
    return (
      <div className="pt-doc">
        <div className="pt-doc-bar">
          <button
            type="button"
            className="pt-link is-quiet"
            onClick={() => setView(null)}
          >
            ← Questionnaires
          </button>
          <button
            type="button"
            className="pt-btn is-small"
            onClick={() =>
              print(<AnswersSheet questionnaire={viewing} client={client} />)
            }
          >
            Download PDF
          </button>
        </div>
        <AnswersSheet questionnaire={viewing} client={client} />
        {printNode}
      </div>
    );

  return (
    <section className="pt-stack">
      <button
        type="button"
        className="pt-btn is-small is-ghost pt-add"
        onClick={() => setBuilding(true)}
      >
        + Send questionnaire
      </button>
      {list.length === 0 ? (
        <p className="pt-quiet">None sent yet.</p>
      ) : (
        <ul className="pt-rows is-admin">
          {list.map((q) => (
            <li key={q.id}>
              <button
                type="button"
                disabled={!q.submitted_at}
                onClick={() => setView(q.id)}
              >
                <b>{q.title}</b>
                <span className="pt-status">Sent {when(q.created_at)}</span>
                <span
                  className={
                    q.submitted_at ? "pt-pill is-paid" : "pt-pill is-unpaid"
                  }
                >
                  {q.submitted_at
                    ? `Answered ${when(q.submitted_at)}`
                    : "Waiting"}
                </span>
              </button>
              <button
                type="button"
                className="pt-x"
                aria-label={`Delete ${q.title}`}
                onClick={() =>
                  window.confirm(
                    `Delete "${q.title}"${q.submitted_at ? " and its answers" : ""}?`,
                  ) && void api.removeQuestionnaire(q.id)
                }
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function QuestionnaireBuilder({
  api,
  client,
  onDone,
}: {
  api: PortalApi;
  client: Profile;
  onDone: () => void;
}) {
  const [title, setTitle] = useState("Project questionnaire");
  const [off, setOff] = useState<Set<string>>(new Set());
  const [extra, setExtra] = useState<Question[]>([]);
  const [text, setText] = useState("");
  const [type, setType] = useState<QType>("long");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const questions = [...MASTER.filter((q) => !off.has(q.id)), ...extra];

  const toggle = (id: string) =>
    setOff((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const add = () => {
    if (!text.trim()) return;
    setExtra((list) => [
      ...list,
      { id: `x-${uid()}`, text: text.trim(), type },
    ]);
    setText("");
  };

  const send = async () => {
    if (!questions.length) return setError("Keep at least one question.");
    setBusy(true);
    try {
      await api.sendQuestionnaire(
        client.id,
        title.trim() || "Project questionnaire",
        questions,
      );
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <section className="pt-panel pt-builder">
      <p className="pt-kicker">Questionnaire · {label(client)}</p>
      <input
        className="pt-field is-title"
        aria-label="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <ul className="pt-checks">
        {MASTER.map((q) => (
          <li key={q.id}>
            <label className={off.has(q.id) ? "is-off" : undefined}>
              <input
                type="checkbox"
                checked={!off.has(q.id)}
                onChange={() => toggle(q.id)}
              />
              <span>{q.text}</span>
            </label>
          </li>
        ))}
        {extra.map((q) => (
          <li key={q.id}>
            <label>
              <input type="checkbox" checked readOnly />
              <span>{q.text}</span>
              <button
                type="button"
                className="pt-x"
                aria-label="Remove"
                onClick={() => setExtra((l) => l.filter((x) => x.id !== q.id))}
              >
                ×
              </button>
            </label>
          </li>
        ))}
      </ul>
      <div className="pt-work-add">
        <input
          className="pt-field"
          placeholder="Add a question"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}
        />
        <Tabs
          label="Answer type"
          value={type}
          onChange={setType}
          options={[
            { id: "short", text: "Short" },
            { id: "long", text: "Long" },
          ]}
        />
        <button
          type="button"
          className="pt-btn is-small is-ghost"
          onClick={add}
        >
          Add
        </button>
      </div>
      <div className="pt-push-foot">
        <p className="pt-error" role="alert">
          {error}
        </p>
        <span className="pt-actions">
          <button type="button" className="pt-link is-quiet" onClick={onDone}>
            Cancel
          </button>
          <button
            type="button"
            className="pt-btn"
            disabled={busy}
            onClick={() => void send()}
          >
            {busy ? "Sending…" : `Send ${questions.length} questions`}{" "}
            <span aria-hidden="true">→</span>
          </button>
        </span>
      </div>
    </section>
  );
}

/* ---------- proposal / contract: plain text → a MABLE page ---------- */

/** "# " heading, "## " sub-heading, "- " bullets, blank lines between paragraphs. */
const META = /^([A-Z][A-Za-z ]{1,20}):\s*(.*)$/;
const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

/**
 * A proposal or contract as a page. "# Project Proposal" becomes a script word over a big one;
 * "Key: value" lines right under it become the header (Prepared for/by on the right);
 * "|" lines become a table, the first row its header.
 */
export function TextSheet({
  text,
  cover = false,
}: {
  text: string;
  cover?: boolean;
}) {
  const blocks = text
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .map((b) => b.split("\n").filter((l) => l.trim()))
    .filter((lines) => lines.length);

  let title: string | null = null;
  let meta: [string, string][] = [];
  if (blocks[0]?.length === 1 && blocks[0][0]!.startsWith("# ")) {
    title = blocks.shift()![0]!.slice(2).trim();
    if (blocks[0]?.every((l) => META.test(l)))
      meta = blocks
        .shift()!
        .map((l) => l.match(META)!.slice(1, 3) as [string, string]);
  }
  const [lead, ...rest] = title?.split(" ") ?? [];
  const parties = /^(prepared|created)/i;
  const prepared = meta.filter(([k]) => parties.test(k));
  const facts = meta.filter(([k]) => !parties.test(k));

  if (cover && title)
    return (
      <article className="pt-sheet pt-text-sheet">
        <section className="pt-ts-cover">
          <span className="pt-inv-mark" role="img" aria-label="MABLE" />
          <h1>
            {title.split(" ").map((word, i) => (
              <span key={i}>{word}</span>
            ))}
          </h1>
          {meta.length > 0 && (
            <div className="pt-ts-cover-foot">
              {meta.map(([k, v]) => (
                <p key={k}>
                  <b>{k}:</b>
                  {v}
                </p>
              ))}
            </div>
          )}
        </section>
        <p className="pt-ts-running">{title}</p>
        <Blocks blocks={blocks} />
      </article>
    );

  return (
    <article className="pt-sheet pt-text-sheet">
      <header className="pt-ts-top">
        <span className="pt-inv-mark" role="img" aria-label="MABLE" />
        {prepared.length > 0 && (
          <p className="pt-ts-prepared">
            {prepared.map(([k, v]) => (
              <span key={k}>
                {k}: <b>{v}</b>
              </span>
            ))}
          </p>
        )}
      </header>
      {title && (
        <h1 className="pt-ts-title">
          {rest.length ? (
            <>
              <em>{lead}</em>
              <span>{rest.join(" ")}</span>
            </>
          ) : (
            <span>{lead}</span>
          )}
        </h1>
      )}
      {facts.length > 0 && (
        <dl className="pt-ts-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <Blocks blocks={blocks} />
    </article>
  );
}

/** the body of a proposal or contract: headings, paragraphs, lists, tables */
function Blocks({ blocks }: { blocks: string[][] }) {
  return (
    <>
      {blocks.map((lines, i) => {
        if (lines.length === 1 && lines[0]!.startsWith("# "))
          return (
            <h1 key={i} className="pt-ts-h1">
              {lines[0]!.slice(2)}
            </h1>
          );
        if (lines.length === 1 && lines[0]!.startsWith("## "))
          return (
            <h2 key={i} className="pt-ts-h2">
              {lines[0]!.slice(3)}
            </h2>
          );
        if (lines[0]!.trim().startsWith("|")) {
          const [head, ...rows] = lines;
          const columns = cells(head!);
          return (
            <table key={i} className="pt-ts-table">
              <thead>
                <tr>
                  {columns.map((c, j) => (
                    <th key={j}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, j) =>
                  row.trim().startsWith("|") ? (
                    <tr key={j}>
                      {cells(row).map((c, k) => (
                        <td key={k}>{c}</td>
                      ))}
                    </tr>
                  ) : (
                    <tr key={j}>
                      <td colSpan={columns.length}>{row}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          );
        }
        if (lines.every((l) => l.startsWith("- ")))
          return (
            <ul key={i} className="pt-ts-list">
              {lines.map((l, j) => (
                <li key={j}>{l.slice(2)}</li>
              ))}
            </ul>
          );
        return (
          <p key={i} className="pt-ts-p">
            {lines.map((l, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {l.startsWith("- ") ? `• ${l.slice(2)}` : l}
              </span>
            ))}
          </p>
        );
      })}
    </>
  );
}
