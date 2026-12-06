# Client portal setup

- `/loop`: clients. Updates, an Inbox (a chat with MABLE, with your requests in it), invoices and progress.
- `/admin`: the studio. Clients, Inbox (one chat per client, like a messaging app, plus access requests), Team and Settings.

Everyone logs in with their email and a 6-digit code we email them. No passwords.

**Try it first:** `npm run dev` runs a demo with Flip & Grill. Log in as `admin@mable.test` on /admin and `team@flipandgrill.test` on /loop (any 6-digit code), in two tabs. A production build without the keys below shows "Back soon".

**Cost: $0.** Supabase free plan, Resend free plan (3,000 emails/month, 100/day), and any free static host (Vercel, Netlify, Cloudflare Pages). One catch: a free Supabase project pauses after 7 days with no activity at all; un-pause it from the dashboard with one click.

## Addresses

| Address | Used for |
| --- | --- |
| `no-reply@mable.cc` | Sends every automated email (welcome, codes, updates, requests, nudges, invoices). Needs no inbox. |
| `studio@mable.cc` | Gets every portal notification (client replies, "done"s, answered questionnaires, access requests). Also the reply-to on every email, so a client hitting Reply lands here. |
| `abrar@mable.cc`, `mirve@mable.cc` | Each admin's own login. Login codes go here, so set each up as a forward to that person's inbox, the same way `studio@` forwards to Gmail. |

## How it works

| Thing | What happens |
| --- | --- |
| New client | Admin → Clients → **+ New client** (project name, email, Project or Ongoing). They get a welcome email that signs them in. |
| Teammate | Admin → Team → **+ Add teammate**. Same welcome email, lands on /admin. |
| Update | Posted on a client → shows on /loop instantly + email to the client. |
| Messages | Each client has one chat. Either side can write any time; your requests and updates appear in it where they happened. A client message emails `studio@` and shows on their tile in admin **Inbox** with an unread count. |
| Request | "We need something" → appears in the client's chat + email. They tap **Reply** (the answer is linked to the request). Only the studio can **Mark done**. |
| Follow-ups | An open request with no reply gets a nudge email every 3 days until it's answered or done. |
| Unknown email at /loop | They can tap **Ask for access** → shows in your admin Inbox (**Add as client** / **Ignore**) + email to you. |
| Questionnaire | Client → Questionnaire → **+ Send questionnaire**: untick questions, add your own, send. The client fills it in on /loop once; after sending it disappears from their side and the answers sit on the client in /admin (with Download PDF). |
| Invoice | Client → Invoices → **+ New invoice**. Numbered automatically (MBL-2026-001…). The client gets an email, sees it on /loop with Download PDF. You switch it Unpaid → Paid. Your bank details live in Settings → Invoice (owner only). Payment itself is outside the portal (bank transfer). |
| Mark complete | **Project**: client keeps read-only access for 30 days, then it closes. **Ongoing**: stays open. **Reopen** undoes it. |

## 1. Supabase (logins + database)

1. Create a project at supabase.com.
2. **SQL editor:** run the five files in `supabase/migrations/` in order (0001 → 0005).
3. **Project Settings → API:** copy the Project URL and `anon` key into `.env` (copy `.env.example`).
4. **Authentication → Sign In / Providers:** turn **off** "Allow new users to sign up". Invites still work; this stops strangers making accounts.
5. **Authentication → URL Configuration:** Site URL `https://mable.cc`; Redirect URLs `https://mable.cc/loop`, `https://mable.cc/admin`, `http://localhost:5173/loop`, `http://localhost:5173/admin`.
6. **Authentication → Email Templates:** paste `supabase/templates/invite.html` into "Invite user" (subject: Welcome to MABLE) and `magic-link.html` into "Magic Link" (subject: `Your MABLE code: {{ .Token }}`). The Magic Link template is what sends the 6-digit code. Under **Authentication → Providers → Email**, keep the code length at 6.
7. Make the first admin: **Authentication → Users → Add user → Send invitation** to `mirve@mable.cc`, then in the SQL editor:
   ```sql
   update public.profiles set role = 'admin', is_owner = true where email = 'mirve@mable.cc';
   ```
   That makes Mirvé the **owner**: the only account that sees **Settings** (invoice details, proposal and contract templates, and Manage team). Add `abrar@mable.cc` and anyone else from Settings → Manage team; they get Clients and Inbox only.

## 2. Email from your domain (Resend)

You don't need Google Workspace. Resend only **sends**; your domain forwarding into Gmail keeps handling everything that comes **in**, so when a client replies to an email it still lands in your Gmail.

1. Sign up at resend.com → **Domains → Add domain** → your domain.
2. Resend shows a few DNS records (on a `send.` subdomain, plus a DKIM record). Add them where you manage your domain's DNS (where you bought it). They don't touch your existing forwarding.
3. Wait for "Verified", then **API Keys → Create**.
4. Login codes and welcome emails go through Supabase. Point it at Resend: Supabase → **Authentication → SMTP Settings** → enable custom SMTP:
   host `smtp.resend.com`, port `465`, user `resend`, password = your Resend API key, sender `no-reply@mable.cc`, name `MABLE`.

Free plan: 3,000 emails a month, 100 a day.

## 3. Email functions

Install the Supabase CLI (`brew install supabase/tap/supabase`), then from this folder:

```bash
supabase login
supabase link --project-ref YOUR-PROJECT-REF
supabase secrets set RESEND_API_KEY=re_xxx MAIL_FROM="MABLE <no-reply@mable.cc>" STUDIO_EMAIL=studio@mable.cc SITE_URL=https://mable.cc CRON_SECRET=pick-a-long-random-string
supabase functions deploy invite
supabase functions deploy notify-client
supabase functions deploy notify-studio
supabase functions deploy request-access
supabase functions deploy nudge --no-verify-jwt
```

- `MAIL_FROM` must be on the domain you verified in Resend (mable.cc).
- Heads-up: heavy cold emailing from `studio@mable.cc` can hurt mable.cc's reputation and push portal emails into spam. If outreach volume grows, send it from a separate domain.

## 4. Follow-up nudges (schedule)

In the Supabase SQL editor (turn on the `pg_cron` and `pg_net` extensions first, under Database → Extensions):

```sql
select cron.schedule('portal-nudges', '0 10 * * *', $$
  select net.http_post(
    url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/nudge',
    headers := '{"x-cron-secret": "THE-SAME-CRON_SECRET"}'::jsonb
  );
$$);
```

This checks once a day at 10:00 UTC; each open request is nudged at most every 3 days.

## 5. Load Flip & Grill

1. /admin → Clients → **+ New client**: "Flip & Grill", their real email, Project.
2. Put that email into `supabase/seed_flip_and_grill.sql` and run it in the SQL editor. This adds their progress list and update history without emailing them.

## 6. Hosting

`/loop` and `/admin` are routes of the same single-page app, so the host must serve `index.html` for them (the same fallback `/contact` and `/faq` already need). Add the two `VITE_SUPABASE_*` values to the host's environment variables before building.

## Security, briefly

Row-level security in the database means a client can only ever read their own things, only admins can post or change roles, and a wrapped project's access ends on its own after 30 days. Roles are only ever set by the `invite` function, never from the browser.
