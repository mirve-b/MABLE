// Emails go out through Resend, from your own domain (MAIL_FROM).
// Replies to them land wherever that address forwards (your Gmail).

const esc = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const short = (text: string, max = 240) => (text.length > max ? `${text.slice(0, max).trimEnd()}…` : text);

/** One short, black-and-pink email: a small label, a title, an optional line, one button. */
export function layout({ kicker, title, line, button, url }: { kicker: string; title: string; line?: string; button: string; url: string }) {
  const html = `<!doctype html>
<html><body style="margin:0;background:#000;padding:40px 16px;font-family:-apple-system,'Helvetica Neue',Arial,sans-serif;color:#e9e3dc">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
      <tr><td style="font-family:Georgia,serif;font-size:20px;letter-spacing:.08em;color:#f7c4d8">MABLE.</td></tr>
      <tr><td style="padding-top:32px;font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:#a3b8c8">${esc(kicker)}</td></tr>
      <tr><td style="padding-top:10px;font-family:Georgia,serif;font-size:28px;line-height:1.2;color:#e9e3dc">${esc(title)}</td></tr>
      ${line ? `<tr><td style="padding-top:14px;font-size:16px;line-height:1.6;color:#c9c1c4;white-space:pre-line">${esc(line)}</td></tr>` : ""}
      <tr><td style="padding-top:28px"><a href="${url}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#f7c4d8;color:#000;font-size:14px;letter-spacing:.06em;text-decoration:none">${esc(button)} &rarr;</a></td></tr>
    </table>
  </td></tr></table>
</body></html>`;
  const text = `${kicker}\n\n${title}\n${line ? `\n${line}\n` : ""}\n${button}: ${url}\n\nMABLE`;
  return { html, text };
}

export async function send(to: string | string[], subject: string, body: { html: string; text: string }) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) throw new Error("RESEND_API_KEY isn't set.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("MAIL_FROM") ?? "MABLE <no-reply@mable.cc>",
      reply_to: Deno.env.get("STUDIO_EMAIL") ?? "studio@mable.cc",
      to: Array.isArray(to) ? to : [to],
      subject,
      ...body,
    }),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(`Email didn't send: ${detail.message ?? res.statusText}`);
  }
}

export const studioEmail = () => {
  const to = Deno.env.get("STUDIO_EMAIL");
  if (!to) throw new Error("STUDIO_EMAIL isn't set.");
  return to;
};
