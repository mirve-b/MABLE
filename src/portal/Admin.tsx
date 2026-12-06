import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  KINDS,
  REQUEST,
  STATUSES,
  STATUS_LABEL,
  isRequest,
  type AccessRequest,
  type Draft,
  type Invite,
  type Plan,
  type PortalApi,
  type TemplateKind,
  type Profile,
  type Message,
  type Update,
} from "./api";
import {
  AdminInvoices,
  AdminQuestionnaires,
  BillingForm,
  TextSheet,
  usePrint,
} from "./docs";
import {
  DEFAULT_TEMPLATES,
  LIST_BLANKS,
  LONG_BLANKS,
  TABLE_BLANKS,
  blanksIn,
  fillBlanks,
} from "./templates";
import { NewClient } from "./setup";
import { Chat, lastEntry, preview } from "./chat";
import {
  Loader,
  Pixel,
  Progress,
  Sq,
  Stage,
  TONE,
  Tabs,
  isEmail,
  label,
  useLive,
  when,
} from "./ui";

type View =
  | { kind: "client"; id: string }
  | { kind: "new"; prefill: AccessRequest | null }
  | { kind: "access" }
  | { kind: "settings" };
type ClientTab =
  "overview" | "messages" | "questionnaire" | "invoices" | "documents";
type SettingsTab = "invoice" | "proposal" | "contract" | "team";

/** /admin: clients down the left, the work space on the right with a tab bar over it. */
export function Admin({ api, me }: { api: PortalApi; me: Profile }) {
  const data = useLive(api, async () => {
    const [clients, team, updates, messages, access] = await Promise.all([
      api.clients(),
      api.team(),
      api.allUpdates(),
      api.allMessages(),
      api.accessRequests(),
    ]);
    return { clients, team, updates, messages, access };
  }, []);
  const [view, setView] = useState<View | null>(null);
  // the tab stays put as you move between clients, so you can compare them
  const [tab, setTab] = useState<ClientTab>("overview");
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("invoice");

  const unseen = useMemo(
    () => data?.messages.filter((m) => !m.from_studio && !m.seen_at) ?? [],
    [data],
  );

  if (!data) return <Loader />;

  const active = data.clients.filter((c) => c.status === "active");
  const wrapped = data.clients.filter((c) => c.status === "complete");
  // first visit: the first client is open
  const current: View | null =
    view ??
    (data.clients[0]
      ? { kind: "client", id: (active[0] ?? wrapped[0])!.id }
      : { kind: "new", prefill: null });
  const client =
    current.kind === "client"
      ? (data.clients.find((c) => c.id === current.id) ?? null)
      : null;

  let i = 0;
  const row = (c: Profile) => {
    const unread = unseen.filter((m) => m.client_id === c.id).length;
    const open = data.updates.filter(
      (u) => u.client_id === c.id && isRequest(u) && !u.done_at,
    ).length;
    const last = lastEntry(
      data.updates.filter((u) => u.client_id === c.id && isRequest(u)),
      data.messages.filter((m) => m.client_id === c.id),
    );
    const on = client?.id === c.id;
    return (
      <li key={c.id} style={{ "--i": i++ } as CSSProperties}>
        <button
          type="button"
          className={on ? "pt-rail-item is-on" : "pt-rail-item"}
          aria-current={on ? "page" : undefined}
          onClick={() => {
            setView({ kind: "client", id: c.id });
            if (unread) setTab("messages");
          }}
        >
          <Sq
            tone={c.status === "complete" ? "mute" : unread ? "pink" : "ivory"}
            live={unread > 0}
          />
          <span className="pt-rail-text">
            <b>{label(c)}</b>
            <small className={unread ? "is-unread" : undefined}>
              {unread
                ? preview(last, true)
                : `${c.plan === "ongoing" ? "Ongoing" : "Project"}${open ? ` · ${open} open` : ""}`}
            </small>
          </span>
          {unread > 0 && <span className="pt-badge">{unread}</span>}
        </button>
      </li>
    );
  };

  const clientTabs = client
    ? ([
        { id: "overview", text: "Overview" },
        {
          id: "messages",
          text: "Messages",
          count: unseen.filter((m) => m.client_id === client.id).length,
        },
        { id: "questionnaire", text: "Questionnaire" },
        { id: "invoices", text: "Invoices" },
        { id: "documents", text: "Documents" },
      ] as const)
    : [];

  return (
    <div className="pt-app">
      <aside className="pt-rail" aria-label="Clients">
        <div className="pt-rail-top">
          <a className="pt-mark" href="/" aria-label="MABLE home">
            <span className="pt-wordmark" aria-hidden="true" />
          </a>
          <span className="pt-side">admin</span>
        </div>

        <button
          type="button"
          className={
            current.kind === "new" ? "pt-rail-new is-on" : "pt-rail-new"
          }
          onClick={() => setView({ kind: "new", prefill: null })}
        >
          <span aria-hidden="true">+</span> New client
        </button>

        <div className="pt-rail-scroll">
          <p className="pt-rail-label">
            Clients <span>{active.length}</span>
          </p>
          {active.length > 0 ? (
            <ul className="pt-rail-list">{active.map(row)}</ul>
          ) : (
            <p className="pt-rail-empty">No active clients.</p>
          )}
          {wrapped.length > 0 && (
            <>
              <p className="pt-rail-label">
                Wrapped <span>{wrapped.length}</span>
              </p>
              <ul className="pt-rail-list">{wrapped.map(row)}</ul>
            </>
          )}
        </div>

        <div className="pt-rail-foot">
          {data.access.length > 0 && (
            <button
              type="button"
              className={
                current.kind === "access"
                  ? "pt-rail-item is-on"
                  : "pt-rail-item"
              }
              onClick={() => setView({ kind: "access" })}
            >
              <Sq tone="pink" live />
              <span className="pt-rail-text">
                <b>Wants access</b>
                <small>{data.access[0]!.email}</small>
              </span>
              <span className="pt-badge">{data.access.length}</span>
            </button>
          )}
          {me.is_owner && (
            <button
              type="button"
              className={
                current.kind === "settings"
                  ? "pt-rail-item is-on"
                  : "pt-rail-item"
              }
              onClick={() => setView({ kind: "settings" })}
            >
              <Sq tone="dusk" />
              <span className="pt-rail-text">
                <b>Settings</b>
              </span>
            </button>
          )}
          <div className="pt-rail-me">
            <span>{me.email}</span>
            <button
              type="button"
              className="pt-link is-quiet"
              onClick={() => void api.signOut()}
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <section className="pt-space">
        {client && (
          <>
            <ClientHead key={`h${client.id}`} api={api} client={client} />
            <Tabs
              bar
              label="Client sections"
              value={tab}
              onChange={setTab}
              options={clientTabs}
            />
            <div
              key={`${client.id}-${tab}`}
              className={
                tab === "messages" ? "pt-space-body is-chat" : "pt-space-body"
              }
            >
              {tab === "overview" && (
                <Overview
                  api={api}
                  client={client}
                  updates={data.updates.filter(
                    (u) => u.client_id === client.id,
                  )}
                  messages={data.messages}
                />
              )}
              {tab === "messages" && (
                <Messages
                  api={api}
                  client={client}
                  updates={data.updates.filter(
                    (u) => u.client_id === client.id && isRequest(u),
                  )}
                  messages={data.messages.filter(
                    (m) => m.client_id === client.id,
                  )}
                  unseen={unseen}
                />
              )}
              {tab === "questionnaire" && (
                <AdminQuestionnaires api={api} client={client} />
              )}
              {tab === "invoices" && (
                <AdminInvoices api={api} client={client} />
              )}
              {tab === "documents" && <Documents api={api} client={client} />}
            </div>
          </>
        )}

        {current.kind === "new" && (
          <>
            <SpaceHead
              title="New client"
              note="Add a project once the proposal and contract are signed."
            />
            <div
              key={`new${current.prefill?.id ?? ""}`}
              className="pt-space-body"
            >
              <NewClient
                api={api}
                prefill={current.prefill}
                onDone={(id) => {
                  if (id) {
                    setTab("overview");
                    setView({ kind: "client", id });
                  } else setView(null);
                }}
              />
            </div>
          </>
        )}

        {current.kind === "access" && (
          <>
            <SpaceHead
              title="Wants access"
              note="People who typed their email at /loop."
            />
            <div className="pt-space-body">
              {data.access.length ? (
                <ul className="pt-access">
                  {data.access.map((a, n) => (
                    <li key={a.id} style={{ "--i": n } as CSSProperties}>
                      <b>{a.email}</b>
                      <span className="pt-status">{when(a.created_at)}</span>
                      <span className="pt-actions">
                        <button
                          type="button"
                          className="pt-link"
                          onClick={() => setView({ kind: "new", prefill: a })}
                        >
                          Add as client
                        </button>
                        <button
                          type="button"
                          className="pt-link is-quiet"
                          onClick={() => void api.ignoreAccess(a.id)}
                        >
                          Ignore
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty text="Nobody waiting." />
              )}
            </div>
          </>
        )}

        {current.kind === "settings" && me.is_owner && (
          <>
            <SpaceHead title="Settings" />
            <Tabs
              bar
              label="Settings"
              value={settingsTab}
              onChange={setSettingsTab}
              options={[
                { id: "invoice", text: "Invoice" },
                { id: "proposal", text: "Proposal" },
                { id: "contract", text: "Contract" },
                { id: "team", text: "Team" },
              ]}
            />
            <div key={settingsTab} className="pt-space-body">
              {settingsTab === "invoice" && <BillingForm api={api} />}
              {(settingsTab === "proposal" || settingsTab === "contract") && (
                <TemplateForm key={settingsTab} api={api} kind={settingsTab} />
              )}
              {settingsTab === "team" && (
                <Team api={api} team={data.team} me={me} />
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function SpaceHead({ title, note }: { title: string; note?: string }) {
  return (
    <header className="pt-space-head">
      <div>
        <h1 className="pt-space-title">{title}</h1>
        {note && <p className="pt-space-meta">{note}</p>}
      </div>
    </header>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="pt-empty">
      <Pixel />
      <p>{text}</p>
    </div>
  );
}

/* ---------- one client ---------- */

function ClientHead({ api, client }: { api: PortalApi; client: Profile }) {
  const [error, setError] = useState("");
  const set = (change: Parameters<PortalApi["setProject"]>[1]) => {
    setError("");
    api.setProject(client.id, change).catch((e: Error) => setError(e.message));
  };
  const complete = client.status === "complete";
  const work =
    useLive(api, () => api.deliverablesFor(client.id), [client.id]) ?? [];
  const left = work.filter((d) => d.status !== "done").length;
  // a project can only be wrapped once every item on its list is done
  const canComplete = work.length > 0 && left === 0;

  return (
    <header className="pt-space-head">
      <div>
        <h1 className="pt-space-title">
          {label(client)}
          {complete && (
            <span className="pt-tag">
              Wrapped{client.completed_at && ` ${when(client.completed_at)}`}
            </span>
          )}
        </h1>
        <p className="pt-space-meta">
          {client.services.length > 0 && <>{client.services.join(" · ")} · </>}
          {client.email}
          {complete &&
            (client.plan === "project"
              ? " · read-only for 30 days"
              : " · ongoing, stays open")}
        </p>
        {error && (
          <p className="pt-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="pt-desk-controls">
        <span className="pt-seg" role="radiogroup" aria-label="Plan">
          {(["project", "ongoing"] as Plan[]).map((plan) => (
            <button
              key={plan}
              type="button"
              role="radio"
              aria-checked={client.plan === plan}
              className={client.plan === plan ? "is-on is-next" : undefined}
              onClick={() => client.plan !== plan && set({ plan })}
            >
              {plan === "project" ? "Project" : "Ongoing"}
            </button>
          ))}
        </span>
        <button
          type="button"
          className={complete ? "pt-btn is-small is-ghost" : "pt-btn is-small"}
          disabled={!complete && !canComplete}
          title={
            !complete && !canComplete
              ? work.length
                ? `${left} item${left === 1 ? "" : "s"} left`
                : "Add the project plan first"
              : undefined
          }
          onClick={() => {
            if (complete) return set({ status: "active" });
            const note =
              client.plan === "project"
                ? " They keep read-only access for 30 days."
                : "";
            if (window.confirm(`Mark ${label(client)} complete?${note}`))
              set({ status: "complete" });
          }}
        >
          {complete ? "Reopen" : "Mark complete"}
        </button>
        {!complete && !canComplete && (
          <span className="pt-hint">
            {work.length
              ? `${left} item${left === 1 ? "" : "s"} left`
              : "No plan yet"}
          </span>
        )}
      </div>
    </header>
  );
}

function Overview({
  api,
  client,
  updates,
  messages,
}: {
  api: PortalApi;
  client: Profile;
  updates: Update[];
  messages: Message[];
}) {
  const complete = client.status === "complete";
  return (
    // wide screens: progress on the left, posting + what's been sent on the right
    <div className="pt-overview">
      <div className="pt-overview-col">
        <WorkEditor api={api} client={client} />
      </div>
      <div className="pt-overview-col">
        {!complete && <PostForm api={api} client={client} />}
        <Sent
          api={api}
          updates={updates}
          messages={messages}
          locked={complete}
        />
      </div>
    </div>
  );
}

/** The conversation with one client: their messages, and the requests we sent. */
function Messages({
  api,
  client,
  updates,
  messages,
  unseen,
}: {
  api: PortalApi;
  client: Profile;
  updates: Update[];
  messages: Message[];
  unseen: Message[];
}) {
  // looking at it marks their messages seen
  const seenIds = unseen
    .filter((m) => m.client_id === client.id)
    .map((m) => m.id)
    .join(",");
  useEffect(() => {
    if (seenIds) void api.markSeen(seenIds.split(","));
  }, [api, seenIds]);

  return (
    <div className="pt-chat-pane">
      <Chat
        api={api}
        client={client}
        updates={updates}
        messages={messages}
        studio
        canAct={client.status === "active"}
      />
    </div>
  );
}

/** Proposal and contract for this client, with their details already in the blanks. */
function Documents({ api, client }: { api: PortalApi; client: Profile }) {
  const [kind, setKind] = useState<TemplateKind>("proposal");
  return (
    <div className="pt-docs">
      <span className="pt-seg" role="radiogroup" aria-label="Document">
        {(["proposal", "contract"] as TemplateKind[]).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            className={kind === k ? "is-on is-next" : undefined}
            onClick={() => setKind(k)}
          >
            {k === "proposal" ? "Proposal" : "Contract"}
          </button>
        ))}
      </span>
      <TemplateForm key={kind} api={api} kind={kind} client={client} />
    </div>
  );
}

/** The client's work list: add things, move them between up next / in progress / done. */
function WorkEditor({ api, client }: { api: PortalApi; client: Profile }) {
  const work =
    useLive(api, () => api.deliverablesFor(client.id), [client.id]) ?? [];
  // a wrapped project's plan is final: no changes, no removals, no new items
  const locked = client.status === "complete";
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const run = (task: Promise<void>) => {
    setError("");
    task.catch((e: Error) => setError(e.message));
  };

  return (
    <section className="pt-panel">
      <div className="pt-panel-head">
        <p className="pt-kicker">Progress</p>
        <Progress work={work} />
      </div>
      {work.length > 0 && (
        <ul className="pt-work-edit">
          {work.map((d) => (
            <li key={d.id} className={`is-${d.status}`}>
              <span className="pt-work-title">{d.title}</span>
              {locked ? (
                <span className="pt-status">
                  {d.done_at
                    ? `Done ${when(d.done_at)}`
                    : STATUS_LABEL[d.status]}
                </span>
              ) : (
                <span
                  className="pt-seg"
                  role="radiogroup"
                  aria-label={`${d.title} status`}
                >
                  {STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      role="radio"
                      aria-checked={d.status === status}
                      className={
                        d.status === status ? `is-on is-${status}` : undefined
                      }
                      onClick={() =>
                        d.status !== status && run(api.setStatus(d.id, status))
                      }
                    >
                      {STATUS_LABEL[status]}
                    </button>
                  ))}
                </span>
              )}
              {/* done work stays on the record, so only unfinished items can be removed */}
              {!locked && d.status !== "done" ? (
                <button
                  type="button"
                  className="pt-x"
                  aria-label={`Remove ${d.title}`}
                  onClick={() =>
                    window.confirm(`Remove "${d.title}"?`) &&
                    run(api.removeDeliverable(d.id))
                  }
                >
                  ×
                </button>
              ) : (
                <span className="pt-x-gap" aria-hidden="true" />
              )}
            </li>
          ))}
        </ul>
      )}
      {!locked && (
        <form
          className="pt-work-add"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            run(
              api
                .addDeliverable(client.id, title, "next")
                .then(() => setTitle("")),
            );
          }}
        >
          <input
            className="pt-field"
            placeholder="Add an item"
            aria-label="New item"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <button className="pt-btn is-small" type="submit">
            Add
          </button>
        </form>
      )}
      {error && (
        <p className="pt-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

const EMPTY: Draft = { stage: "Update", title: "", body: "", link: "" };

/** Post an update, or a request (lands in the client's inbox). Both email the client. */
function PostForm({ api, client }: { api: PortalApi; client: Profile }) {
  // closed until you choose what to post
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const request = draft.stage === REQUEST;
  const set = (key: keyof Draft, value: string) => {
    setNote(null);
    setDraft((d) => ({ ...d, [key]: value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.title.trim())
      return setNote({ ok: false, text: "Add a title." });
    if (draft.link.trim() && !/^https?:\/\//i.test(draft.link.trim()))
      return setNote({ ok: false, text: "Links start with https://" });
    setBusy(true);
    try {
      const { error } = await api.push(client.id, draft);
      setDraft(EMPTY);
      if (error) setNote({ ok: false, text: `Saved. Email failed: ${error}` });
      else {
        setNote({
          ok: true,
          text: request ? "Request sent." : "Update posted.",
        });
        setOpen(false);
      }
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const start = (stage: string) => {
    setNote(null);
    setDraft({ ...EMPTY, stage });
    setOpen(true);
  };

  if (!open)
    return (
      <div className="pt-panel pt-post-start">
        <div className="pt-post-buttons">
          <button
            type="button"
            className="pt-btn is-small is-ghost"
            onClick={() => start("Update")}
          >
            + Post update
          </button>
          <button
            type="button"
            className="pt-btn is-small is-ghost"
            onClick={() => start(REQUEST)}
          >
            + Send request
          </button>
        </div>
        {note && (
          <p className={note.ok ? "pt-ok" : "pt-error"} role="status">
            {note.text}
          </p>
        )}
      </div>
    );

  return (
    <form className="pt-panel pt-push" onSubmit={submit} noValidate>
      <p className="pt-kicker">{request ? "New request" : "New update"}</p>
      {!request && (
        <div className="pt-kinds" role="radiogroup" aria-label="Stage">
          {KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={draft.stage === kind}
              className={draft.stage === kind ? "pt-kind is-on" : "pt-kind"}
              style={{ "--tone": TONE[kind] } as CSSProperties}
              onClick={() => set("stage", kind)}
            >
              {kind}
            </button>
          ))}
        </div>
      )}
      <input
        className="pt-field is-title"
        placeholder={request ? "What do you need?" : "Title"}
        aria-label="Title"
        value={draft.title}
        onChange={(e) => set("title", e.target.value)}
      />
      <textarea
        className="pt-field"
        rows={2}
        placeholder="Details (optional)"
        aria-label="Details"
        value={draft.body}
        onChange={(e) => set("body", e.target.value)}
      />
      {!request && (
        <input
          className="pt-field"
          type="url"
          placeholder="Link (optional)"
          aria-label="Link"
          value={draft.link}
          onChange={(e) => set("link", e.target.value)}
        />
      )}
      <div className="pt-push-foot">
        <p className={note?.ok === false ? "pt-error" : "pt-ok"} role="status">
          {note?.text}
        </p>
        <span className="pt-actions">
          <button
            type="button"
            className="pt-link is-quiet"
            onClick={() => (setOpen(false), setNote(null))}
          >
            Cancel
          </button>
          <button className="pt-btn" type="submit" disabled={busy}>
            {busy ? "Sending…" : request ? "Send request" : "Post update"}{" "}
            <span aria-hidden="true">→</span>
          </button>
        </span>
      </div>
    </form>
  );
}

function Sent({
  api,
  updates,
  messages,
  locked,
}: {
  api: PortalApi;
  updates: Update[];
  messages: Message[];
  locked: boolean;
}) {
  const [error, setError] = useState("");
  if (!updates.length) return null;

  const status = (u: Update) => {
    if (isRequest(u)) {
      const count = messages.filter(
        (m) => m.update_id === u.id && !m.from_studio,
      ).length;
      return `${u.done_at ? "Done" : "Open"}${count ? ` · ${count} repl${count === 1 ? "y" : "ies"}` : ""}`;
    }
    return u.read_at
      ? `Seen ${when(u.read_at)}`
      : u.emailed_at
        ? "Emailed"
        : "Not emailed";
  };

  return (
    <div className="pt-history">
      <p className="pt-kicker">Sent</p>
      {error && (
        <p className="pt-error" role="alert">
          {error}
        </p>
      )}
      <ol>
        {updates.map((u) => (
          <li key={u.id}>
            <Stage stage={u.stage} />
            <b>{u.title}</b>
            <span className="pt-status">{status(u)}</span>
            <span className="pt-actions">
              {!locked && !u.read_at && !u.done_at && (
                <button
                  type="button"
                  className="pt-link"
                  onClick={() =>
                    api.notify(u.id).catch((e: Error) => setError(e.message))
                  }
                >
                  Resend
                </button>
              )}
              <button
                type="button"
                className="pt-link is-quiet"
                onClick={() =>
                  window.confirm(`Delete "${u.title}"?`) &&
                  api.remove(u.id).catch((e: Error) => setError(e.message))
                }
              >
                Delete
              </button>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function TemplateForm({
  api,
  kind,
  client,
}: {
  api: PortalApi;
  kind: TemplateKind;
  client?: Profile;
}) {
  const saved = useLive(api, () => api.template(kind), [kind]);
  const billing = useLive(api, () => api.billing(), []);
  const [text, setText] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [printNode, print] = usePrint();

  // start from the saved template, or MABLE's default one
  useEffect(() => {
    if (saved !== null && text === null)
      setText(saved || DEFAULT_TEMPLATES[kind]);
  }, [saved, text, kind]);

  // the client's details and their plan go straight into the blanks
  const plan = useLive(
    api,
    () => (client ? api.deliverablesFor(client.id) : Promise.resolve([])),
    [client?.id],
  );
  useEffect(() => {
    if (!client || !plan) return;
    setValues((v) => ({
      Client: client.company || client.name,
      "Client contact": client.name,
      "Client email": client.email,
      Services: client.services.join(", "),
      Plan: plan.map((d) => d.title).join("\n"),
      ...v,
    }));
  }, [client, plan]);

  // the studio's own blanks and today's date are filled for you
  useEffect(() => {
    if (!billing) return;
    setValues((v) => ({
      Date: new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      Studio: billing.studio,
      "Studio email": billing.email,
      "Studio address": billing.address.replace(/\n/g, ", "),
      "Studio site": "mable.cc",
      ...v,
    }));
  }, [billing]);

  if (text === null) return <Loader />;

  const blanks = blanksIn(text);
  const left = blanks.filter((b) => !values[b]?.trim()).length;
  const set = (key: string, value: string) => {
    setNote("");
    setValues((v) => ({ ...v, [key]: value }));
  };

  return (
    <div className="pt-panel pt-template-panel">
      {blanks.length > 0 && (
        <div className="pt-blanks">
          <p className="pt-kicker">
            Fill in · {left ? `${left} left` : "all filled"}
          </p>
          <div className="pt-blanks-grid">
            {blanks.map((key) =>
              LIST_BLANKS.has(key) ||
              LONG_BLANKS.has(key) ||
              TABLE_BLANKS.has(key) ? (
                <label key={key} className="is-wide">
                  <span>
                    {key}
                    {LIST_BLANKS.has(key) && " · one per line"}
                    {TABLE_BLANKS.has(key) && " · task | date, one per line"}
                  </span>
                  <textarea
                    className="pt-field"
                    rows={4}
                    placeholder={
                      TABLE_BLANKS.has(key)
                        ? "Research and concepts | 12 Jan\nDesign | 2 Feb"
                        : undefined
                    }
                    value={values[key] ?? ""}
                    onChange={(e) => set(key, e.target.value)}
                  />
                </label>
              ) : (
                <label key={key}>
                  <span>{key}</span>
                  <input
                    className="pt-field"
                    value={values[key] ?? ""}
                    onChange={(e) => set(key, e.target.value)}
                  />
                </label>
              ),
            )}
          </div>
        </div>
      )}

      <p className="pt-kicker">Document</p>
      <textarea
        className="pt-field pt-template"
        rows={22}
        spellCheck
        value={text}
        onChange={(e) => {
          setNote("");
          setText(e.target.value);
        }}
      />
      <p className="pt-quiet pt-template-hint">
        # heading · ## sub-heading · - bullet · [anything in brackets] becomes a
        box above
        {kind === "contract" &&
          " · not legal advice: have a lawyer check it once before first use"}
      </p>

      <div className="pt-push-foot">
        <p className="pt-ok" role="status">
          {note}
        </p>
        <span className="pt-actions">
          <button
            type="button"
            className="pt-link is-quiet"
            onClick={() =>
              window.confirm(
                "Go back to MABLE's default? Your edits here are lost.",
              ) && (setText(DEFAULT_TEMPLATES[kind]), setNote(""))
            }
          >
            Reset
          </button>
          {!client && (
            <button
              type="button"
              className="pt-btn is-small is-ghost"
              onClick={() =>
                api.saveTemplate(kind, text).then(
                  () => setNote("Saved as the template."),
                  (err: Error) => setNote(err.message),
                )
              }
            >
              Save as template
            </button>
          )}
          <button
            type="button"
            className="pt-btn is-small"
            onClick={() => {
              if (
                left &&
                !window.confirm(
                  `${left} blank${left === 1 ? " is" : "s are"} still empty. Export anyway?`,
                )
              )
                return;
              print(<TextSheet text={fillBlanks(text, values)} cover />);
            }}
          >
            Export PDF
          </button>
        </span>
      </div>
      {printNode}
    </div>
  );
}

/* ---------- team ---------- */

function Team({
  api,
  team,
  me,
}: {
  api: PortalApi;
  team: Profile[];
  me: Profile;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="pt-team">
      <ul className="pt-access">
        {team.map((p) => (
          <li key={p.id}>
            <b>{p.name || p.email}</b>
            <span className="pt-status">
              {p.id === me.id ? "You" : p.email}
              {p.is_owner && " · Owner"}
            </span>
          </li>
        ))}
      </ul>
      {adding ? (
        <InviteForm api={api} role="admin" onDone={() => setAdding(false)} />
      ) : (
        <button
          type="button"
          className="pt-btn is-small is-ghost"
          onClick={() => setAdding(true)}
        >
          + Add teammate
        </button>
      )}
    </div>
  );
}

/* ---------- invite (clients and teammates) ---------- */

function InviteForm({
  api,
  role,
  prefill,
  onDone,
}: {
  api: PortalApi;
  role: "client" | "admin";
  prefill?: AccessRequest | null;
  onDone: () => void;
}) {
  const [form, setForm] = useState<Invite>({
    email: prefill?.email ?? "",
    name: "",
    company: "",
    role,
    plan: "project",
    requestId: prefill?.id,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof Invite, value: string) => {
    setError("");
    setForm((f) => ({ ...f, [key]: value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isEmail(form.email)) return setError("Check the email.");
    if (role === "client" && !form.company.trim() && !form.name.trim())
      return setError("Add a project name.");
    setBusy(true);
    try {
      await api.invite(form);
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="pt-panel pt-invite" onSubmit={submit} noValidate>
      <p className="pt-kicker">
        {role === "admin" ? "New teammate" : "New client"}
      </p>
      {role === "client" && (
        <input
          className="pt-field is-title"
          placeholder="Project name"
          value={form.company}
          onChange={(e) => set("company", e.target.value)}
        />
      )}
      <input
        className="pt-field"
        placeholder="Name"
        value={form.name}
        onChange={(e) => set("name", e.target.value)}
      />
      <input
        className="pt-field"
        type="email"
        placeholder="Email"
        value={form.email}
        onChange={(e) => set("email", e.target.value)}
      />
      {role === "client" && (
        <Tabs
          label="Plan"
          value={form.plan}
          onChange={(plan) => setForm((f) => ({ ...f, plan }))}
          options={[
            { id: "project", text: "Project" },
            { id: "ongoing", text: "Ongoing" },
          ]}
        />
      )}
      <div className="pt-push-foot">
        <p className="pt-error" role="alert">
          {error}
        </p>
        <span className="pt-actions">
          <button type="button" className="pt-link is-quiet" onClick={onDone}>
            Cancel
          </button>
          <button className="pt-btn is-small" type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send invite"}
          </button>
        </span>
      </div>
    </form>
  );
}
