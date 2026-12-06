// Runs on a schedule (see PORTAL_SETUP.md). Header: x-cron-secret: <CRON_SECRET>.
// Every open request that's had no answer for 3 days gets a friendly nudge email, every 3 days until it's done.
import { json, service, siteUrl } from "../_shared/admin.ts";
import { layout, send } from "../_shared/mail.ts";

const EVERY_DAYS = 3;

Deno.serve(async (req) => {
  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) return json({ error: "Nope." }, 401);
  const db = service();
  const cutoff = new Date(Date.now() - EVERY_DAYS * 864e5).toISOString();

  const { data: open } = await db
    .from("updates")
    .select("id,title,client_id,created_at,nudged_at,nudges")
    .eq("stage", "Request")
    .is("done_at", null);

  let sent = 0;
  for (const request of open ?? []) {
    if ((request.nudged_at ?? request.created_at) > cutoff) continue;
    // any client message since the request counts as an answer
    const { count } = await db.from("messages").select("id", { count: "exact", head: true })
      .eq("client_id", request.client_id).eq("from_studio", false).gt("created_at", request.created_at);
    if (count) continue;
    const { data: client } = await db.from("profiles").select("email,status").eq("id", request.client_id).single();
    if (!client || client.status !== "active") continue;

    try {
      await send(client.email, `Quick nudge: ${request.title}`, layout({
        kicker: "Still need this",
        title: request.title,
        button: "Respond",
        url: `${siteUrl()}/loop`,
      }));
      await db.from("updates").update({ nudged_at: new Date().toISOString(), nudges: request.nudges + 1 }).eq("id", request.id);
      sent++;
    } catch {
      /* try again next run */
    }
  }
  return json({ sent });
});
