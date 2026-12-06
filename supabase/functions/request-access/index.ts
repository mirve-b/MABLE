// POST { email } — anyone (no sign-in). Someone typed an email at /loop that isn't on the list.
// Saves an access request for /admin and emails the studio. Always answers "ok" so it can't be used
// to find out who is a client.
import { cors, json, service, siteUrl } from "../_shared/admin.ts";
import { layout, send, studioEmail } from "../_shared/mail.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const { email } = await req.json().catch(() => ({}));
  const address = String(email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 200) return json({ error: "That email doesn't look right." }, 400);

  const db = service();
  const { data: known } = await db.from("profiles").select("id").eq("email", address).maybeSingle();
  if (known) return json({ ok: true });

  // a light brake on spam: at most 20 open requests an hour
  const hourAgo = new Date(Date.now() - 36e5).toISOString();
  const { count } = await db.from("access_requests").select("id", { count: "exact", head: true }).gte("created_at", hourAgo);
  if ((count ?? 0) >= 20) return json({ ok: true });

  // one open request per email (a unique index); a repeat just does nothing
  const { error } = await db.from("access_requests").insert({ email: address });
  if (!error) {
    await send(studioEmail(), `Access request: ${address}`, layout({
      kicker: "Someone wants in",
      title: address,
      button: "Review in admin",
      url: `${siteUrl()}/admin`,
    })).catch(() => {});
  }
  return json({ ok: true });
});
