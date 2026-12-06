import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { isRequest, type Message, type PortalApi, type Profile, type Update } from "./api";
import { label, when } from "./ui";

type Entry = { at: string; message?: Message; update?: Update };

const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const stamp = (iso: string) => {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? time.format(d) : `${when(iso)} · ${time.format(d)}`;
};

/** turns pasted links into real ones */
export function linkify(text: string) {
  return text.split(/(https?:\/\/\S+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noreferrer">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

/** The latest thing in a conversation, for the tile preview. */
export function lastEntry(updates: Update[], messages: Message[]): Entry | null {
  const all: Entry[] = [...updates.map((u) => ({ at: u.created_at, update: u })), ...messages.map((m) => ({ at: m.created_at, message: m }))];
  return all.sort((a, b) => b.at.localeCompare(a.at))[0] ?? null;
}

export function preview(entry: Entry | null, studio: boolean) {
  if (!entry) return "No messages yet";
  if (entry.message) return `${entry.message.from_studio === studio ? "You: " : ""}${entry.message.body}`;
  const u = entry.update!;
  return `${isRequest(u) ? "Request" : u.stage}: ${u.title}`;
}

/**
 * One client's conversation, the same on both sides: messages as bubbles, and the studio's
 * requests and updates dropped in where they happened. `studio` says who is looking.
 */
export function Chat({
  api,
  client,
  updates,
  messages,
  studio,
  canAct,
  fit = false,
}: {
  api: PortalApi;
  client: Profile;
  updates: Update[];
  messages: Message[];
  studio: boolean;
  canAct: boolean;
  /** size the box to end at the bottom of the window, so the reply box is always on screen */
  fit?: boolean;
}) {
  const [text, setText] = useState("");
  const [about, setAbout] = useState<Update | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!fit) return;
    const size = () => {
      const el = root.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      // fill what's left of the window under it; never shorter than a usable chat
      el.style.height = `${Math.max(360, window.innerHeight - top - 20)}px`;
    };
    size();
    window.addEventListener("resize", size);
    return () => window.removeEventListener("resize", size);
  }, [fit]);
  const field = useRef<HTMLTextAreaElement>(null);

  const entries = useMemo<Entry[]>(
    () =>
      [...updates.map((u) => ({ at: u.created_at, update: u })), ...messages.map((m) => ({ at: m.created_at, message: m }))].sort((a, b) =>
        a.at.localeCompare(b.at),
      ),
    [updates, messages],
  );

  // keep the newest at the bottom in view
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);

  useEffect(() => setAbout(null), [client.id]);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const send = (event?: FormEvent) => {
    event?.preventDefault();
    if (!text.trim() || busy) return;
    void run(async () => {
      await api.sendMessage(client.id, text, studio, about?.id);
      setText("");
      setAbout(null);
    });
  };

  const title = (id: string | null) => updates.find((u) => u.id === id)?.title;

  return (
    <div className="pt-chat" ref={root}>
      <div className="pt-chat-stream" ref={scroller}>
        {entries.length === 0 && <p className="pt-quiet pt-chat-empty">{studio ? "Nothing yet. Say hi." : "Nothing yet. Say hi to MABLE."}</p>}
        {entries.map((entry) => {
          if (entry.message) {
            const m = entry.message;
            const mine = m.from_studio === studio;
            const re = title(m.update_id);
            return (
              <div key={m.id} className={mine ? "pt-bubble is-mine" : "pt-bubble"}>
                {re && <span className="pt-bubble-re">↪ {re}</span>}
                <p>{linkify(m.body)}</p>
                <span className="pt-bubble-meta">
                  {mine ? "You" : m.from_studio ? "MABLE" : label(client)} · {stamp(m.created_at)}
                </span>
              </div>
            );
          }
          const u = entry.update!;
          const request = isRequest(u);
          return (
            <div key={u.id} className={request ? `pt-chat-card is-request${u.done_at ? " is-closed" : ""}` : "pt-chat-card"}>
              <span className="pt-chat-kind">
                {request ? (u.done_at ? `Request · done ${when(u.done_at)}` : studio ? "Request · open" : "We need") : `Update · ${u.stage}`}
                <time dateTime={u.created_at}>{stamp(u.created_at)}</time>
              </span>
              <b>{u.title}</b>
              {u.body && <p>{u.body}</p>}
              {u.link && (
                <a className="pt-open" href={u.link} target="_blank" rel="noreferrer">
                  Open <span aria-hidden="true">↗</span>
                </a>
              )}
              {request && !u.done_at && canAct && (
                <span className="pt-chat-actions">
                  <button
                    type="button"
                    className="pt-link"
                    onClick={() => {
                      setAbout(u);
                      field.current?.focus();
                    }}
                  >
                    Reply
                  </button>
                  {/* only the studio closes a request */}
                  {studio && (
                    <button type="button" className="pt-link is-quiet" disabled={busy} onClick={() => void run(() => api.resolve(u.id, false))}>
                      Mark done
                    </button>
                  )}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {canAct ? (
        <form className="pt-composer" onSubmit={send}>
          {about && (
            <span className="pt-composer-re">
              ↪ {about.title}
              <button type="button" aria-label="Not replying to this" onClick={() => setAbout(null)}>
                ×
              </button>
            </span>
          )}
          <div className="pt-composer-row">
            <textarea
              ref={field}
              className="pt-field"
              rows={1}
              placeholder={studio ? `Message ${label(client)}` : "Message MABLE"}
              aria-label="Message"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) send(e);
              }}
            />
            <button className="pt-btn is-small" type="submit" disabled={busy || !text.trim()}>
              Send
            </button>
          </div>
          {error && (
            <p className="pt-error" role="alert">
              {error}
            </p>
          )}
        </form>
      ) : (
        <p className="pt-quiet pt-chat-closed">This project is wrapped. Messages are read-only.</p>
      )}
    </div>
  );
}
