import { useEffect, useState } from "react";
import { STATUS_LABEL, canAct, closesOn, isRequest, type PortalApi, type Profile, type Status } from "./api";
import { ClientInvoices, QuestionnaireForm } from "./docs";
import { Chat } from "./chat";
import { Loader, Progress, Tabs, label, useLive, when } from "./ui";

const ORDER: Status[] = ["doing", "next", "done"];

/** /loop: the same simple page for every project. Updates and inbox on the left, progress on the right. */
export function Loop({ api, me }: { api: PortalApi; me: Profile }) {
  const data = useLive(
    api,
    async () => {
      const [updates, work, questionnaires, invoices] = await Promise.all([
        api.updatesFor(me.id),
        api.deliverablesFor(me.id),
        api.questionnairesFor(me.id),
        api.invoicesFor(me.id),
      ]);
      const messages = await api.messagesFor(me.id);
      return { updates, work, messages, questionnaires, invoices };
    },
    [me.id],
  );

  // anything that arrived unread stays marked "new" for this visit
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    const unread = data?.updates.filter((u) => !u.read_at).map((u) => u.id) ?? [];
    if (!unread.length) return;
    setFresh((s) => (unread.every((id) => s.has(id)) ? s : new Set([...s, ...unread])));
    void api.markRead(unread);
  }, [api, data]);

  const active = canAct(me);
  const closes = closesOn(me);
  const updates = data?.updates.filter((u) => !isRequest(u)) ?? [];
  const requests = data?.updates.filter(isRequest) ?? [];
  const open = requests.filter((r) => !r.done_at);
  const work = [...(data?.work ?? [])].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));

  const forms = active ? (data?.questionnaires ?? []) : [];
  const invoices = data?.invoices ?? [];
  const unseen = data?.messages.filter((m) => m.from_studio && !m.seen_at).length ?? 0;
  const waiting = open.length + forms.length + unseen;
  const [tab, setTab] = useState<"updates" | "inbox" | "invoices" | null>(null);
  const [filling, setFilling] = useState<string | null>(null);
  const [sentNote, setSentNote] = useState(false);
  // land on the inbox when something is waiting on them
  const shown = tab ?? (waiting ? "inbox" : "updates");
  const form = forms.find((q) => q.id === filling);

  // opening the inbox counts as reading the studio's messages
  useEffect(() => {
    if (shown === "inbox" && unseen) void api.markMessagesSeen();
  }, [api, shown, unseen]);

  return (
    <section className="pt-loop">
      <div className="pt-loop-head">
        <p className="pt-kicker">{me.plan === "ongoing" ? "Ongoing with MABLE" : "Your project"}</p>
        <h1 className="pt-title">{label(me)}</h1>
        {!active && (
          <p className="pt-wrapped">
            Wrapped{me.completed_at && ` ${when(me.completed_at)}`}
            {me.plan === "project" && closes && ` · open until ${when(closes)}`}
          </p>
        )}
      </div>

      {data === null ? (
        <Loader />
      ) : (
        <div className="pt-loop-grid">
          <section className="pt-loop-feed">
            {form ? (
              <QuestionnaireForm
                api={api}
                questionnaire={form}
                onClose={(sent) => {
                  setFilling(null);
                  setSentNote(sent);
                }}
              />
            ) : (
              <>
            <Tabs
              label="Sections"
              value={shown}
              onChange={setTab}
              options={[
                { id: "updates", text: "Updates" },
                { id: "inbox", text: "Inbox", count: waiting },
                ...(invoices.length ? [{ id: "invoices" as const, text: "Invoices", count: invoices.filter((i) => i.status === "unpaid").length }] : []),
              ]}
            />

            {shown === "updates" &&
              (updates.length ? (
                <ol className="pt-feed">
                  {updates.map((u) => (
                    <li key={u.id} className={fresh.has(u.id) ? "is-new" : undefined}>
                      <div className="pt-feed-top">
                        <span>{u.stage}</span>
                        <time dateTime={u.created_at}>{when(u.created_at)}</time>
                        {fresh.has(u.id) && <span className="pt-new">New</span>}
                      </div>
                      <h3>{u.title}</h3>
                      {u.body && <p>{u.body}</p>}
                      {u.link && (
                        <a className="pt-open" href={u.link} target="_blank" rel="noreferrer">
                          Open <span aria-hidden="true">↗</span>
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="pt-quiet">Nothing yet.</p>
              ))}

            {shown === "inbox" && forms.length > 0 && (
              <ol className="pt-feed">
                {forms.map((q) => (
                  <li key={q.id} className="is-request is-form">
                    <div className="pt-feed-top">
                      <span>To fill in</span>
                      <time dateTime={q.created_at}>{when(q.created_at)}</time>
                    </div>
                    <h3>{q.title}</h3>
                    <p>{q.questions.length} questions · a few minutes</p>
                    <button type="button" className="pt-btn is-small pt-form-go" onClick={() => (setSentNote(false), setFilling(q.id))}>
                      Fill it in <span aria-hidden="true">→</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            {shown === "inbox" && sentNote && <p className="pt-ok">Sent. Thank you!</p>}

            {shown === "invoices" && <ClientInvoices api={api} me={me} invoices={invoices} />}

            {shown === "inbox" && (
              <Chat api={api} client={me} updates={requests} messages={data.messages} studio={false} canAct={active} />
            )}
              </>
            )}
          </section>

          <aside className="pt-loop-side">
            <p className="pt-kicker">Progress</p>
            {work.length ? (
              <>
                <Progress work={work} />
                <ul className="pt-list">
                  {work.map((d) => (
                    <li key={d.id} className={`is-${d.status}`}>
                      <i aria-hidden="true" />
                      <span>{d.title}</span>
                      <em>{d.status === "done" && d.done_at ? when(d.done_at) : STATUS_LABEL[d.status]}</em>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="pt-quiet">Coming soon.</p>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
