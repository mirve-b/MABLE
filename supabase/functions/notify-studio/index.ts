// POST { messageId } | { doneId } | { questionnaireId } — the signed-in client.
// Tells the studio (STUDIO_EMAIL) that a client sent a message, marked a request done, or sent a questionnaire.
import { caller, cors, json, siteUrl } from "../_shared/admin.ts";
import { layout, send, short, studioEmail } from "../_shared/mail.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const who = await caller(req);
  if (!who) return json({ error: "Sign in first." }, 401);
  const { messageId, doneId, questionnaireId } = await req.json().catch(() => ({}));

  const { data: me } = await who.db.from("profiles").select("company,name,email").eq("id", who.user.id).single();
  const client = me?.company || me?.name || me?.email || "A client";

  try {
    if (messageId) {
      const { data: message } = await who.db.from("messages").select("*").eq("id", messageId).single();
      // only the author's own client message can trigger this
      if (!message || message.author_id !== who.user.id || message.from_studio) return json({ error: "Not found." }, 404);
      const { data: update } = message.update_id
        ? await who.db.from("updates").select("title").eq("id", message.update_id).single()
        : { data: null };
      await send(studioEmail(), `${client}: ${short(message.body, 60)}`, layout({
        kicker: update ? `${client} · re: ${update.title}` : `Message from ${client}`,
        title: short(message.body, 160),
        button: "Open inbox",
        url: `${siteUrl()}/admin`,
      }));
      return json({ ok: true });
    }

    if (questionnaireId) {
      const { data: q } = await who.db.from("questionnaires").select("title,client_id,submitted_at").eq("id", questionnaireId).single();
      if (!q || q.client_id !== who.user.id || !q.submitted_at) return json({ error: "Not found." }, 404);
      await send(studioEmail(), `${client} answered: ${q.title}`, layout({
        kicker: `${client} sent it back`,
        title: q.title,
        button: "Read answers",
        url: `${siteUrl()}/admin`,
      }));
      return json({ ok: true });
    }

    if (doneId) {
      const { data: update } = await who.db.from("updates").select("title,client_id,done_at").eq("id", doneId).single();
      if (!update || update.client_id !== who.user.id || !update.done_at) return json({ error: "Not found." }, 404);
      await send(studioEmail(), `${client} marked done: ${update.title}`, layout({
        kicker: `${client} marked it done`,
        title: update.title,
        button: "Open admin",
        url: `${siteUrl()}/admin`,
      }));
      return json({ ok: true });
    }
    return json({ error: "Nothing to send." }, 400);
  } catch (error) {
    return json({ error: (error as Error).message }, 502);
  }
});
