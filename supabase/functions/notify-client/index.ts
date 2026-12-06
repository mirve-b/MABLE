// POST { updateId } | { messageId } | { questionnaireId } | { invoiceId } — admins only.
// Emails the client about a new update, a request, a studio message, a questionnaire or an invoice.
import { cors, json, requireAdmin, siteUrl } from "../_shared/admin.ts";
import { layout, send, short } from "../_shared/mail.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const auth = await requireAdmin(req);
  if (!auth) return json({ error: "Admins only." }, 403);
  const { updateId, messageId, questionnaireId, invoiceId } = await req.json().catch(() => ({}));
  const url = `${siteUrl()}/loop`;
  const emailOf = async (clientId: string) =>
    (await auth.db.from("profiles").select("email").eq("id", clientId).single()).data?.email as string | undefined;

  try {
    if (questionnaireId) {
      const { data: q } = await auth.db.from("questionnaires").select("title,client_id,questions").eq("id", questionnaireId).single();
      const to = q && (await emailOf(q.client_id));
      if (!q || !to) return json({ error: "Not found." }, 404);
      await send(to, `A few questions from MABLE`, layout({
        kicker: "Questionnaire",
        title: q.title,
        line: `${(q.questions as unknown[]).length} questions. Takes a few minutes.`,
        button: "Fill it in",
        url,
      }));
      return json({ ok: true });
    }

    if (invoiceId) {
      const { data: inv } = await auth.db.from("invoices").select("*").eq("id", invoiceId).single();
      const to = inv && (await emailOf(inv.client_id));
      if (!inv || !to) return json({ error: "Not found." }, 404);
      const sub = (inv.items as { qty: number; price: number }[]).reduce((t, i) => t + Number(i.qty) * Number(i.price), 0);
      const total = sub + Math.round(sub * Number(inv.tax_rate ?? 0)) / 100;
      let amount = `${inv.currency} ${total.toFixed(2)}`;
      try {
        amount = new Intl.NumberFormat("en", { style: "currency", currency: inv.currency }).format(total);
      } catch { /* keep the plain one */ }
      await send(to, `Invoice ${inv.number}`, layout({
        kicker: `Invoice ${inv.number}`,
        title: amount,
        line: inv.due_on ? `Due ${new Date(inv.due_on).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : undefined,
        button: "View invoice",
        url,
      }));
      return json({ ok: true });
    }

    if (messageId) {
      const { data: message } = await auth.db.from("messages").select("body,client_id,from_studio").eq("id", messageId).single();
      if (!message || !message.from_studio) return json({ error: "Not found." }, 404);
      const to = await emailOf(message.client_id);
      if (!to) return json({ error: "Not found." }, 404);
      await send(to, "New message from MABLE", layout({ kicker: "Message from MABLE", title: short(message.body, 120), button: "Reply", url }));
      return json({ ok: true });
    }

    const { data: update } = await auth.db.from("updates").select("*").eq("id", updateId).single();
    if (!update) return json({ error: "Update not found." }, 404);
    const { data: client } = await auth.db.from("profiles").select("email").eq("id", update.client_id).single();
    if (!client) return json({ error: "Client not found." }, 404);

    const request = update.stage === "Request";
    await send(
      client.email,
      request ? `We need something: ${update.title}` : update.title,
      layout({
        kicker: request ? "Request from MABLE" : update.stage,
        title: update.title,
        line: update.body ? short(update.body) : undefined,
        button: request ? "Respond" : "See it",
        url,
      }),
    );
    const emailedAt = new Date().toISOString();
    await auth.db.from("updates").update({ emailed_at: emailedAt }).eq("id", update.id);
    return json({ emailed_at: emailedAt });
  } catch (error) {
    return json({ error: (error as Error).message }, 502);
  }
});
