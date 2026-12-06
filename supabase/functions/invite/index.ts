// POST { email, name, company, role: "client" | "admin", plan: "project" | "ongoing", services?, requestId? } — admins only.
// Creates the account and sends the welcome/sign-in email (Supabase's invite template, sent through Resend SMTP).
import { cors, json, requireAdmin, siteUrl } from "../_shared/admin.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const auth = await requireAdmin(req);
  if (!auth) return json({ error: "Admins only." }, 403);

  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "That email doesn't look right." }, 400);
  const role = body.role === "admin" ? "admin" : "client";
  // only the owner adds teammates
  if (role === "admin") {
    const { data: me } = await auth.db.from("profiles").select("is_owner").eq("id", auth.user.id).single();
    if (!me?.is_owner) return json({ error: "Only the owner can add teammates." }, 403);
  }
  const plan = body.plan === "ongoing" ? "ongoing" : "project";
  const name = String(body.name ?? "").trim();
  const company = String(body.company ?? "").trim();
  const services = Array.isArray(body.services) ? body.services.map(String).slice(0, 12) : [];

  const { data, error } = await auth.db.auth.admin.inviteUserByEmail(email, {
    data: { name, company },
    redirectTo: `${siteUrl()}/${role === "admin" ? "admin" : "loop"}`,
  });
  if (error) {
    const taken = /already|registered|exists/i.test(error.message);
    return json({ error: taken ? "Already has an account." : error.message }, taken ? 409 : 400);
  }

  // role is set here, never from the sign-up metadata, so nobody can make themselves an admin
  const id = data.user!.id;
  await auth.db.from("profiles").upsert({ id, email, name, company, role, plan, services });
  if (body.requestId) await auth.db.from("access_requests").update({ handled_at: new Date().toISOString() }).eq("id", body.requestId);
  return json({ id });
});
