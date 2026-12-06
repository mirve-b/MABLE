import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_BILLING } from "./master";

/* ---------- types ---------- */

export type Role = "client" | "admin";
export type Plan = "project" | "ongoing";

export type Profile = {
  id: string;
  email: string;
  name: string;
  company: string;
  role: Role;
  /** the studio owner: the only one who sees Settings */
  is_owner?: boolean;
  plan: Plan;
  /** what we're doing for them, e.g. ["Design", "Development"] */
  services: string[];
  status: "active" | "complete";
  completed_at: string | null;
  created_at: string;
};

export type Update = {
  id: string;
  client_id: string;
  stage: string;
  title: string;
  body: string;
  link: string | null;
  created_at: string;
  emailed_at: string | null;
  read_at: string | null;
  /** requests only: when it was marked done */
  done_at: string | null;
};

/** One line in a client's conversation. `update_id` is set when it answers a request. */
export type Message = {
  id: string;
  client_id: string;
  update_id: string | null;
  author_id: string | null;
  from_studio: boolean;
  body: string;
  link: string | null;
  created_at: string;
  seen_at: string | null;
};

export type Status = "done" | "doing" | "next";

/** One piece of work on the client's list. */
export type Deliverable = {
  id: string;
  client_id: string;
  title: string;
  status: Status;
  position: number;
  created_at: string;
  done_at: string | null;
};

export type QType = "short" | "long" | "choice";
export type Question = { id: string; text: string; type: QType; options?: string[] };
export type Answers = Record<string, string | string[]>;

export type Questionnaire = {
  id: string;
  client_id: string;
  title: string;
  questions: Question[];
  answers: Answers | null;
  created_at: string;
  submitted_at: string | null;
};

export type LineItem = { description: string; qty: number; price: number };
export type InvoiceStatus = "unpaid" | "paid" | "void";

export type Invoice = {
  id: string;
  client_id: string;
  number: string;
  issued_on: string;
  due_on: string | null;
  currency: string;
  items: LineItem[];
  /** percent */
  tax_rate: number;
  /** billing name / address lines printed under the client */
  bill_to: string;
  notes: string;
  status: InvoiceStatus;
  paid_at: string | null;
  created_at: string;
};

export type InvoiceDraft = Omit<Invoice, "id" | "status" | "paid_at" | "created_at">;

/** the studio's details printed on every invoice */
export type Billing = {
  studio: string;
  address: string;
  email: string;
  phone: string;
  /** bank details, one per line, "Label: value" */
  payment: string;
  /** printed under Terms */
  terms: string;
  currency: string;
  terms_days: number;
  /** default tax percent for new invoices */
  tax_rate: number;
};

export const subtotal = (items: LineItem[]) => items.reduce((sum, i) => sum + (Number(i.qty) || 0) * (Number(i.price) || 0), 0);
export const taxOf = (items: LineItem[], rate: number) => Math.round(subtotal(items) * (Number(rate) || 0)) / 100;
export const invoiceTotal = (items: LineItem[], rate = 0) => subtotal(items) + taxOf(items, rate);

export type AccessRequest = { id: string; email: string; created_at: string; handled_at: string | null };

export type Draft = { stage: string; title: string; body: string; link: string };
export type Invite = {
  email: string;
  name: string;
  company: string;
  role: Role;
  plan: Plan;
  services?: string[];
  requestId?: string;
};
/** The update was saved either way; `error` says why the email didn't go out. */
export type Pushed = { update: Update; error?: string };

/** A request: the studio needs something from the client. Lives in the client's inbox. */
export const REQUEST = "Request";
export const KINDS = ["Update", "Kickoff", "Design", "Build", "Review", "Launch"] as const;
export const STATUSES: readonly Status[] = ["doing", "next", "done"];
export const STATUS_LABEL: Record<Status, string> = { done: "Done", doing: "In progress", next: "Up next" };
/** wrapped one-off projects stay readable this long */
export const GRACE_DAYS = 30;

export const isRequest = (u: Update) => u.stage === REQUEST;
/** can the client still do things (reply, mark done)? */
export const canAct = (p: Profile) => p.status === "active";
/** can the client still look? */
export const canSee = (p: Profile) =>
  p.status === "active" ||
  p.plan === "ongoing" ||
  (!!p.completed_at && Date.now() - Date.parse(p.completed_at) < GRACE_DAYS * 864e5);
export const closesOn = (p: Profile) =>
  p.completed_at ? new Date(Date.parse(p.completed_at) + GRACE_DAYS * 864e5) : null;

export interface PortalApi {
  demo: boolean;
  session(): Promise<string | null>;
  onAuth(listener: () => void): () => void;
  /** fires whenever anything changes, here or anywhere else */
  watch(listener: () => void): () => void;
  /** emails a 6-digit code (throws NOT_LISTED for unknown emails) */
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  /** an unknown email asks for access (always resolves; never reveals who is a client) */
  requestAccess(email: string): Promise<void>;
  signOut(): Promise<void>;
  me(): Promise<Profile | null>;

  // client + admin
  updatesFor(clientId: string): Promise<Update[]>;
  deliverablesFor(clientId: string): Promise<Deliverable[]>;
  messagesFor(clientId: string): Promise<Message[]>;
  markRead(ids: string[]): Promise<void>;
  /** a message in the client's conversation; `about` links it to a request */
  sendMessage(clientId: string, body: string, fromStudio: boolean, about?: string | null): Promise<void>;
  /** the client has looked at their conversation */
  markMessagesSeen(): Promise<void>;
  resolve(updateId: string, byClient: boolean): Promise<void>;

  // admin
  clients(): Promise<Profile[]>;
  team(): Promise<Profile[]>;
  allUpdates(): Promise<Update[]>;
  allMessages(): Promise<Message[]>;
  accessRequests(): Promise<AccessRequest[]>;
  ignoreAccess(id: string): Promise<void>;
  /** creates the account and sends the welcome email; resolves to the new user's id */
  invite(invite: Invite): Promise<string>;
  setProject(clientId: string, change: Partial<Pick<Profile, "plan" | "status">>): Promise<void>;
  /** admin: client messages seen */
  markSeen(messageIds: string[]): Promise<void>;
  push(clientId: string, draft: Draft): Promise<Pushed>;
  notify(updateId: string): Promise<string>;
  remove(updateId: string): Promise<void>;
  addDeliverable(clientId: string, title: string, status: Status): Promise<void>;
  setStatus(id: string, status: Status): Promise<void>;
  removeDeliverable(id: string): Promise<void>;

  // questionnaires
  questionnairesFor(clientId: string): Promise<Questionnaire[]>;
  sendQuestionnaire(clientId: string, title: string, questions: Question[]): Promise<void>;
  submitQuestionnaire(id: string, answers: Answers): Promise<void>;
  removeQuestionnaire(id: string): Promise<void>;

  // invoices
  invoicesFor(clientId: string): Promise<Invoice[]>;
  nextInvoiceNumber(): Promise<string>;
  createInvoice(draft: InvoiceDraft): Promise<{ invoice: Invoice; error?: string }>;
  setInvoiceStatus(id: string, status: InvoiceStatus): Promise<void>;
  removeInvoice(id: string): Promise<void>;
  billing(): Promise<Billing>;
  saveBilling(billing: Billing): Promise<void>;
  /** owner: the proposal / contract template text */
  template(kind: TemplateKind): Promise<string>;
  saveTemplate(kind: TemplateKind, text: string): Promise<void>;
}

export type TemplateKind = "proposal" | "contract";

/** MBL-2026-007 style numbers, counting up through the year */
const nextNumber = (existing: string[]) => {
  const year = new Date().getFullYear();
  const prefix = `MBL-${year}-`;
  const top = existing.filter((n) => n.startsWith(prefix)).map((n) => Number(n.slice(prefix.length)) || 0);
  return `${prefix}${String(Math.max(0, ...top) + 1).padStart(3, "0")}`;
};

const friendly = (message: string) =>
  /signups not allowed|user not found/i.test(message)
    ? NOT_LISTED
    : /rate limit|too many/i.test(message)
      ? "Too many tries. Give it a minute."
      : message;

/** thrown by sendLink for an email that isn't on the list */
export const NOT_LISTED = "not-listed";

const byPosition = (a: Deliverable, b: Deliverable) => a.position - b.position || a.created_at.localeCompare(b.created_at);
const newest = <T extends { created_at: string }>(list: T[]) => [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
const now = () => new Date().toISOString();

/** ever-increasing list positions (seconds, plus one per call), so items added in a row keep their order */
let lastPosition = 0;
const nextPosition = () => (lastPosition = Math.max(lastPosition + 1, Math.floor(Date.now() / 1000)));

/** demo ids: unique even when several are made in the same millisecond */
const demoId = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/* ---------- live: Supabase ---------- */

function live(sb: SupabaseClient): PortalApi {
  const must = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(friendly(error.message));
    return data;
  };

  // edge function call that surfaces the function's own { error } message
  async function call<T>(name: string, body: Record<string, unknown>): Promise<T> {
    const { data, error } = await sb.functions.invoke(name, { body });
    if (error) {
      let message = error.message;
      try {
        message = (await (error as { context: Response }).context.json()).error ?? message;
      } catch {
        /* keep the generic message */
      }
      throw new Error(message);
    }
    return data as T;
  }

  const uid = async () => (await sb.auth.getUser()).data.user?.id;

  return {
    demo: false,
    async session() {
      const { data } = await sb.auth.getSession();
      return data.session?.user.id ?? null;
    },
    onAuth(listener) {
      // defer: Supabase warns against awaiting its own calls inside this callback
      const { data } = sb.auth.onAuthStateChange(() => setTimeout(listener, 0));
      return () => data.subscription.unsubscribe();
    },
    watch(listener) {
      let channel = sb.channel(`portal-${Math.random().toString(36).slice(2)}`);
      for (const table of ["updates", "deliverables", "messages", "access_requests", "profiles", "questionnaires", "invoices", "settings"])
        channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, () => listener());
      channel.subscribe();
      return () => void sb.removeChannel(channel);
    },
    async sendCode(email) {
      must(await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } }));
    },
    async verifyCode(email, code) {
      const { error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
      if (error) throw new Error(/expired|invalid/i.test(error.message) ? "That code didn't work. Check it, or get a new one." : error.message);
    },
    async requestAccess(email) {
      await call("request-access", { email });
    },
    async signOut() {
      await sb.auth.signOut();
    },
    async me() {
      const id = await uid();
      if (!id) return null;
      return (await sb.from("profiles").select("*").eq("id", id).maybeSingle()).data as Profile | null;
    },

    async updatesFor(clientId) {
      return must(
        await sb.from("updates").select("*").eq("client_id", clientId).order("created_at", { ascending: false }),
      ) as Update[];
    },
    async deliverablesFor(clientId) {
      return (must(await sb.from("deliverables").select("*").eq("client_id", clientId)) as Deliverable[]).sort(byPosition);
    },
    async messagesFor(clientId) {
      return must(
        await sb.from("messages").select("*").eq("client_id", clientId).order("created_at", { ascending: true }),
      ) as Message[];
    },
    async markRead(ids) {
      must(await sb.rpc("mark_read", { ids }));
    },
    async sendMessage(clientId, body, fromStudio, about) {
      const row = must(
        await sb
          .from("messages")
          .insert({
            client_id: clientId,
            update_id: about ?? null,
            author_id: await uid(),
            from_studio: fromStudio,
            body: body.trim(),
            link: body.match(/https?:\/\/\S+/)?.[0] ?? null,
          })
          .select("id")
          .single(),
      ) as { id: string };
      // the email is a bonus: the message is saved even if it doesn't go out
      await call(fromStudio ? "notify-client" : "notify-studio", { messageId: row.id }).catch(() => {});
    },
    async markMessagesSeen() {
      must(await sb.rpc("mark_messages_seen"));
    },
    async resolve(updateId, byClient) {
      must(await sb.rpc("resolve_request", { request_id: updateId }));
      if (byClient) await call("notify-studio", { doneId: updateId }).catch(() => {});
    },

    async clients() {
      return must(await sb.from("profiles").select("*").eq("role", "client").order("created_at", { ascending: false })) as Profile[];
    },
    async team() {
      return must(await sb.from("profiles").select("*").eq("role", "admin").order("created_at")) as Profile[];
    },
    async allUpdates() {
      return must(await sb.from("updates").select("*").order("created_at", { ascending: false })) as Update[];
    },
    async allMessages() {
      return must(await sb.from("messages").select("*").order("created_at", { ascending: true })) as Message[];
    },
    async accessRequests() {
      return must(
        await sb.from("access_requests").select("*").is("handled_at", null).order("created_at", { ascending: false }),
      ) as AccessRequest[];
    },
    async ignoreAccess(id) {
      must(await sb.from("access_requests").update({ handled_at: now() }).eq("id", id));
    },
    async invite(invite) {
      return (await call<{ id: string }>("invite", { ...invite })).id;
    },
    async setProject(clientId, change) {
      const patch: Record<string, unknown> = { ...change };
      if (change.status) patch.completed_at = change.status === "complete" ? now() : null;
      must(await sb.from("profiles").update(patch).eq("id", clientId));
    },
    async markSeen(messageIds) {
      if (messageIds.length) must(await sb.from("messages").update({ seen_at: now() }).in("id", messageIds).is("seen_at", null));
    },
    async push(clientId, draft) {
      const update = must(
        await sb
          .from("updates")
          .insert({
            client_id: clientId,
            stage: draft.stage,
            title: draft.title.trim(),
            body: draft.body.trim(),
            link: draft.link.trim() || null,
            created_by: await uid(),
          })
          .select()
          .single(),
      ) as Update;
      try {
        const { emailed_at } = await call<{ emailed_at: string }>("notify-client", { updateId: update.id });
        return { update: { ...update, emailed_at } };
      } catch (error) {
        return { update, error: (error as Error).message };
      }
    },
    async notify(updateId) {
      return (await call<{ emailed_at: string }>("notify-client", { updateId })).emailed_at;
    },
    async remove(updateId) {
      must(await sb.from("updates").delete().eq("id", updateId));
    },
    async addDeliverable(clientId, title, status) {
      must(
        await sb.from("deliverables").insert({
          client_id: clientId,
          title: title.trim(),
          status,
          position: nextPosition(),
          done_at: status === "done" ? now() : null,
        }),
      );
    },
    async setStatus(id, status) {
      must(await sb.from("deliverables").update({ status, done_at: status === "done" ? now() : null }).eq("id", id));
    },
    async removeDeliverable(id) {
      must(await sb.from("deliverables").delete().eq("id", id));
    },

    async questionnairesFor(clientId) {
      return must(
        await sb.from("questionnaires").select("*").eq("client_id", clientId).order("created_at", { ascending: false }),
      ) as Questionnaire[];
    },
    async sendQuestionnaire(clientId, title, questions) {
      const row = must(
        await sb.from("questionnaires").insert({ client_id: clientId, title, questions }).select("id").single(),
      ) as { id: string };
      await call("notify-client", { questionnaireId: row.id }).catch(() => {});
    },
    async submitQuestionnaire(id, answers) {
      must(await sb.rpc("submit_questionnaire", { questionnaire_id: id, given: answers }));
      await call("notify-studio", { questionnaireId: id }).catch(() => {});
    },
    async removeQuestionnaire(id) {
      must(await sb.from("questionnaires").delete().eq("id", id));
    },

    async invoicesFor(clientId) {
      return must(
        await sb.from("invoices").select("*").eq("client_id", clientId).order("issued_on", { ascending: false }),
      ) as Invoice[];
    },
    async nextInvoiceNumber() {
      const rows = must(await sb.from("invoices").select("number")) as { number: string }[];
      return nextNumber(rows.map((r) => r.number));
    },
    async createInvoice(draft) {
      const invoice = must(await sb.from("invoices").insert(draft).select().single()) as Invoice;
      try {
        await call("notify-client", { invoiceId: invoice.id });
        return { invoice };
      } catch (error) {
        return { invoice, error: (error as Error).message };
      }
    },
    async setInvoiceStatus(id, status) {
      must(await sb.from("invoices").update({ status, paid_at: status === "paid" ? now() : null }).eq("id", id));
    },
    async removeInvoice(id) {
      must(await sb.from("invoices").delete().eq("id", id));
    },
    async billing() {
      const row = (await sb.from("settings").select("value").eq("key", "billing").maybeSingle()).data as { value: Billing } | null;
      return { ...DEFAULT_BILLING, ...(row?.value ?? {}) };
    },
    async saveBilling(billing) {
      must(await sb.from("settings").upsert({ key: "billing", value: billing, updated_at: now() }));
    },
    async template(kind) {
      const row = (await sb.from("settings").select("value").eq("key", kind).maybeSingle()).data as { value: { text?: string } } | null;
      return row?.value?.text ?? "";
    },
    async saveTemplate(kind, text) {
      must(await sb.from("settings").upsert({ key: kind, value: { text }, updated_at: now() }));
    },
  };
}

/* ---------- demo: local data so the portal can be tried before Supabase is set up (dev only) ---------- */

export const DEMO_ADMIN = "admin@mable.test";
export const DEMO_CLIENT = "team@flipandgrill.test";
/** a second admin, to see the studio side without Settings */
export const DEMO_TEAMMATE = "abrar@mable.test";
const KEY = "mable:portal-demo-v11";

type Store = {
  profiles: Profile[];
  updates: Update[];
  deliverables: Deliverable[];
  messages: Message[];
  access: AccessRequest[];
  questionnaires: Questionnaire[];
  invoices: Invoice[];
  billing: Billing;
  templates: Record<string, string>;
};

const ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString();

function seed(): Store {
  const fg = "demo-flip-and-grill";
  let n = 0;
  const update = (stage: string, title: string, body: string, days: number, read = true): Update => ({
    id: `u${++n}`,
    client_id: fg,
    stage,
    title,
    body,
    link: null,
    created_at: ago(days),
    emailed_at: ago(days),
    read_at: read ? ago(days - 0.5) : null,
    done_at: null,
  });
  const item = (title: string, status: Status, position: number, days: number): Deliverable => ({
    id: `d${position}`,
    client_id: fg,
    title,
    status,
    position,
    created_at: ago(40),
    done_at: status === "done" ? ago(days) : null,
  });
  const person = (id: string, email: string, name: string, company: string, role: Role, days: number): Profile => ({
    id,
    email,
    name,
    company,
    role,
    plan: "project",
    services: role === "client" ? ["Design", "Development", "Content"] : [],
    status: "active",
    completed_at: null,
    created_at: ago(days),
  });
  return {
    profiles: [
      { ...person("demo-admin", DEMO_ADMIN, "Mirvé", "MABLE", "admin", 60), is_owner: true },
      person("demo-abrar", DEMO_TEAMMATE, "Abrar", "MABLE", "admin", 50),
      person(fg, DEMO_CLIENT, "", "Flip & Grill", "client", 40),
    ],
    updates: [
      update("Kickoff", "Welcome to your loop", "Updates, requests and progress live here.", 38),
      update("Design", "Logomark and wordmark are done", "Final files are in your shared folder.", 30),
      update("Design", "First social posts are ready", "", 21),
      update("Design", "Website design is done", "Next: we build it.", 14),
      update("Launch", "Your website is live", "Next: your domain.", 5),
      update(REQUEST, "Send us your domain login", "Where you bought the domain, so we can point it at the site.", 1, false),
    ],
    deliverables: [
      item("Logomark", "done", 1, 30),
      item("Wordmark", "done", 2, 30),
      item("Social media posts", "done", 3, 21),
      item("Website design", "done", 4, 14),
      item("Website build and deploy", "done", 5, 5),
      item("Domain for the site", "next", 6, 0),
      item("Brand campaign", "next", 7, 0),
      item("Brand strategy book", "next", 8, 0),
    ],
    messages: [],
    access: [],
    questionnaires: [],
    invoices: [
      {
        id: "i1",
        client_id: fg,
        number: `MBL-${new Date().getFullYear()}-001`,
        issued_on: ago(30).slice(0, 10),
        due_on: ago(16).slice(0, 10),
        currency: "USD",
        items: [
          { description: "Logomark", qty: 1, price: 700 },
          { description: "Wordmark", qty: 1, price: 500 },
          { description: "Social media posts", qty: 6, price: 80 },
        ],
        tax_rate: 0,
        bill_to: "Flip & Grill",
        notes: "",
        status: "paid",
        paid_at: ago(18),
        created_at: ago(30),
      },
    ],
    templates: {},
    billing: { ...DEFAULT_BILLING, payment: "Bank: Demo Bank\nAccount name: MABLE\nIBAN: XX00 0000 0000 0000\nSWIFT: DEMOXXXX" },
  };
}

function demo(): PortalApi {
  const authListeners = new Set<() => void>();
  const dataListeners = new Set<() => void>();
  // each side keeps its own sign-in, so /admin and /loop can be open side by side as different people
  const meKey = () => `${KEY}:me:${window.location.pathname.startsWith("/admin") ? "admin" : "loop"}`;

  const load = (): Store => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw) as Store;
    } catch {
      /* fall through to a fresh seed */
    }
    return seed();
  };
  let store = load();
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      /* demo still works on this page */
    }
    dataListeners.forEach((l) => l());
  };
  const getMe = () => {
    try {
      return localStorage.getItem(meKey());
    } catch {
      return null;
    }
  };
  const setMe = (id: string | null) => {
    try {
      if (id) localStorage.setItem(meKey(), id);
      else localStorage.removeItem(meKey());
    } catch {
      /* ignore */
    }
    authListeners.forEach((l) => l());
  };
  const meProfile = () => store.profiles.find((p) => p.id === getMe()) ?? null;

  // another tab changed the data: reload it (the demo's "real time")
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    store = load();
    dataListeners.forEach((l) => l());
  });

  const wait = () => new Promise((r) => setTimeout(r, 200));
  const visible = (clientId: string) => {
    const me = meProfile();
    const client = store.profiles.find((p) => p.id === clientId);
    return !!me && !!client && (me.role === "admin" || (me.id === clientId && canSee(client)));
  };

  return {
    demo: true,
    async session() {
      return getMe();
    },
    onAuth(listener) {
      authListeners.add(listener);
      return () => authListeners.delete(listener);
    },
    watch(listener) {
      dataListeners.add(listener);
      return () => dataListeners.delete(listener);
    },
    async sendCode(email) {
      await wait();
      if (!store.profiles.some((p) => p.email === email.toLowerCase())) throw new Error(NOT_LISTED);
    },
    async verifyCode(email, code) {
      await wait();
      // demo: any 6 digits work
      if (!/^\d{6}$/.test(code)) throw new Error("That code didn't work. Check it, or get a new one.");
      setMe(store.profiles.find((p) => p.email === email.toLowerCase())?.id ?? null);
    },
    async requestAccess(email) {
      await wait();
      const address = email.trim().toLowerCase();
      if (store.profiles.some((p) => p.email === address) || store.access.some((a) => a.email === address && !a.handled_at)) return;
      store.access.push({ id: demoId("a"), email: address, created_at: now(), handled_at: null });
      save();
    },
    async signOut() {
      setMe(null);
    },
    async me() {
      return meProfile();
    },

    async updatesFor(clientId) {
      return visible(clientId) ? newest(store.updates.filter((u) => u.client_id === clientId)) : [];
    },
    async deliverablesFor(clientId) {
      return visible(clientId) ? store.deliverables.filter((d) => d.client_id === clientId).sort(byPosition) : [];
    },
    async messagesFor(clientId) {
      return visible(clientId)
        ? store.messages.filter((m) => m.client_id === clientId).sort((a, b) => a.created_at.localeCompare(b.created_at))
        : [];
    },
    async markRead(ids) {
      store.updates = store.updates.map((u) => (ids.includes(u.id) && !u.read_at ? { ...u, read_at: now() } : u));
      save();
    },
    async sendMessage(clientId, body, fromStudio, about) {
      await wait();
      store.messages.push({
        id: demoId("m"),
        client_id: clientId,
        update_id: about ?? null,
        author_id: getMe(),
        from_studio: fromStudio,
        body: body.trim(),
        link: body.match(/https?:\/\/\S+/)?.[0] ?? null,
        created_at: now(),
        seen_at: null,
      });
      save();
    },
    async markMessagesSeen() {
      const me = getMe();
      if (!store.messages.some((m) => m.client_id === me && m.from_studio && !m.seen_at)) return;
      store.messages = store.messages.map((m) => (m.client_id === me && m.from_studio && !m.seen_at ? { ...m, seen_at: now() } : m));
      save();
    },
    async resolve(updateId) {
      if (meProfile()?.role !== "admin") throw new Error("Only the studio can close a request.");
      store.updates = store.updates.map((u) => (u.id === updateId && !u.done_at ? { ...u, done_at: now() } : u));
      save();
    },

    async clients() {
      return newest(store.profiles.filter((p) => p.role === "client"));
    },
    async team() {
      return store.profiles.filter((p) => p.role === "admin");
    },
    async allUpdates() {
      return newest(store.updates);
    },
    async allMessages() {
      return [...store.messages].sort((a, b) => a.created_at.localeCompare(b.created_at));
    },
    async accessRequests() {
      return newest(store.access.filter((a) => !a.handled_at));
    },
    async ignoreAccess(id) {
      store.access = store.access.map((a) => (a.id === id ? { ...a, handled_at: now() } : a));
      save();
    },
    async invite(invite) {
      await wait();
      const email = invite.email.trim().toLowerCase();
      if (store.profiles.some((p) => p.email === email)) throw new Error("Already has an account.");
      const id = demoId("demo-");
      store.profiles.push({
        id,
        email,
        name: invite.name.trim(),
        company: invite.company.trim(),
        role: invite.role,
        plan: invite.plan,
        services: invite.services ?? [],
        status: "active",
        completed_at: null,
        created_at: now(),
      });
      if (invite.requestId)
        store.access = store.access.map((a) => (a.id === invite.requestId ? { ...a, handled_at: now() } : a));
      save();
      return id;
    },
    async setProject(clientId, change) {
      store.profiles = store.profiles.map((p) =>
        p.id !== clientId
          ? p
          : {
              ...p,
              ...change,
              completed_at: change.status ? (change.status === "complete" ? now() : null) : p.completed_at,
            },
      );
      save();
    },
    async markSeen(messageIds) {
      if (!messageIds.length) return;
      store.messages = store.messages.map((m) => (messageIds.includes(m.id) && !m.seen_at ? { ...m, seen_at: now() } : m));
      save();
    },
    async push(clientId, draft) {
      await wait();
      const update: Update = {
        id: demoId("u"),
        client_id: clientId,
        stage: draft.stage,
        title: draft.title.trim(),
        body: draft.body.trim(),
        link: draft.link.trim() || null,
        created_at: now(),
        emailed_at: now(),
        read_at: null,
        done_at: null,
      };
      store.updates.push(update);
      save();
      return { update };
    },
    async notify(updateId) {
      const at = now();
      store.updates = store.updates.map((u) => (u.id === updateId ? { ...u, emailed_at: at } : u));
      save();
      return at;
    },
    async remove(updateId) {
      store.updates = store.updates.filter((u) => u.id !== updateId);
      store.messages = store.messages.map((m) => (m.update_id === updateId ? { ...m, update_id: null } : m));
      save();
    },
    async addDeliverable(clientId, title, status) {
      store.deliverables.push({
        id: demoId("d"),
        client_id: clientId,
        title: title.trim(),
        status,
        position: nextPosition(),
        created_at: now(),
        done_at: status === "done" ? now() : null,
      });
      save();
    },
    async setStatus(id, status) {
      store.deliverables = store.deliverables.map((d) =>
        d.id === id ? { ...d, status, done_at: status === "done" ? now() : null } : d,
      );
      save();
    },
    async removeDeliverable(id) {
      store.deliverables = store.deliverables.filter((d) => d.id !== id);
      save();
    },

    async questionnairesFor(clientId) {
      const me = meProfile();
      const list = newest(store.questionnaires.filter((q) => q.client_id === clientId));
      // like the database: clients only see ones they haven't sent back
      return me?.role === "admin" ? list : list.filter((q) => !q.submitted_at);
    },
    async sendQuestionnaire(clientId, title, questions) {
      await wait();
      store.questionnaires.push({ id: demoId("q"), client_id: clientId, title, questions, answers: null, created_at: now(), submitted_at: null });
      save();
    },
    async submitQuestionnaire(id, answers) {
      await wait();
      store.questionnaires = store.questionnaires.map((q) => (q.id === id ? { ...q, answers, submitted_at: now() } : q));
      save();
    },
    async removeQuestionnaire(id) {
      store.questionnaires = store.questionnaires.filter((q) => q.id !== id);
      save();
    },

    async invoicesFor(clientId) {
      const me = meProfile();
      const list = store.invoices.filter((i) => i.client_id === clientId).sort((a, b) => b.issued_on.localeCompare(a.issued_on));
      return me?.role === "admin" ? list : list.filter((i) => i.status !== "void");
    },
    async nextInvoiceNumber() {
      return nextNumber(store.invoices.map((i) => i.number));
    },
    async createInvoice(draft) {
      await wait();
      const invoice: Invoice = { ...draft, id: demoId("i"), status: "unpaid", paid_at: null, created_at: now() };
      store.invoices.push(invoice);
      save();
      return { invoice };
    },
    async setInvoiceStatus(id, status) {
      store.invoices = store.invoices.map((i) => (i.id === id ? { ...i, status, paid_at: status === "paid" ? now() : null } : i));
      save();
    },
    async removeInvoice(id) {
      store.invoices = store.invoices.filter((i) => i.id !== id);
      save();
    },
    async billing() {
      return store.billing;
    },
    async saveBilling(billing) {
      if (!meProfile()?.is_owner) throw new Error("Only the owner can change settings.");
      store.billing = billing;
      save();
    },
    async template(kind) {
      return store.templates[kind] ?? "";
    },
    async saveTemplate(kind, text) {
      if (!meProfile()?.is_owner) throw new Error("Only the owner can change settings.");
      store.templates = { ...store.templates, [kind]: text };
      save();
    },
  };
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Live Supabase when configured; the local demo in dev; null (shows "not connected") in a production build without keys. */
export const api: PortalApi | null =
  url && key ? live(createClient(url, key)) : import.meta.env.DEV ? demo() : null;
