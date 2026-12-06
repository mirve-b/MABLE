// Shared bits for the portal's edge functions (Deno).
import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** Service-role client: bypasses row-level security, so only use it after checking the caller. */
export const service = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

/** The signed-in caller (any role), or null. */
export async function caller(req: Request): Promise<{ db: SupabaseClient; user: User } | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const db = service();
  const { data } = await db.auth.getUser(token);
  return data.user ? { db, user: data.user } : null;
}

/** The calling user if they are an admin, otherwise null. */
export async function requireAdmin(req: Request): Promise<{ db: SupabaseClient; user: User } | null> {
  const who = await caller(req);
  if (!who) return null;
  const { data: profile } = await who.db.from("profiles").select("role").eq("id", who.user.id).single();
  return profile?.role === "admin" ? who : null;
}

export const siteUrl = () => (Deno.env.get("SITE_URL") ?? "http://localhost:5173").replace(/\/$/, "");
