-- Flip & Grill: the work so far and the history of updates.
-- 1. Invite the client from /admin first (company "Flip & Grill"), so their profile exists.
-- 2. Replace the email below with theirs, then run this once in the Supabase SQL editor.
--    The updates go in already marked as emailed and read, so nobody gets a pile of emails.

do $$
declare
  fg uuid := (select id from public.profiles where email = 'CLIENT@EMAIL.COM');
begin
  if fg is null then
    raise exception 'Invite Flip & Grill from /admin first, then put their email in this file.';
  end if;

  insert into public.deliverables (client_id, title, status, position, done_at) values
    (fg, 'Logomark', 'done', 1, now()),
    (fg, 'Wordmark', 'done', 2, now()),
    (fg, 'Social media posts', 'done', 3, now()),
    (fg, 'Website design', 'done', 4, now()),
    (fg, 'Website build and deploy', 'done', 5, now()),
    (fg, 'Domain for the site', 'next', 6, null),
    (fg, 'Brand campaign', 'next', 7, null),
    (fg, 'Brand strategy book', 'next', 8, null);

  insert into public.updates (client_id, stage, title, body, created_at, emailed_at, read_at) values
    (fg, 'Kickoff', 'Welcome to your loop', 'Everything on Flip & Grill lives here: updates, files and what''s coming next.', now() - interval '4 minutes', now(), now()),
    (fg, 'Design', 'Logomark and wordmark are done', 'Both are final and ready to use. The full files are in your shared folder.', now() - interval '3 minutes', now(), now()),
    (fg, 'Design', 'First social posts are ready', 'The first set of posts is designed and ready to go out.', now() - interval '2 minutes', now(), now()),
    (fg, 'Design', 'Website design is done', 'Every page is designed. Next step: we build it.', now() - interval '1 minute', now(), now()),
    (fg, 'Launch', 'Your website is live', 'Designed, built and deployed. Next up: connecting your domain.', now(), now(), null);
end $$;
