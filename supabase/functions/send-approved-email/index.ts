// Finance Insights — send approved outreach emails from your Outlook mailbox.
//
// The dashboard calls this function right after you click "Approve & send".
// It sends every outreach email with status 'approved' through Microsoft Graph,
// from MAIL_FROM (your Microsoft 365 mailbox), saves a copy in Sent Items, and
// marks it 'sent' (or 'failed' with the error, so you can retry).
// Only signed-in dashboard admins can call it. Setup: agents/client-finder/README.md
//
// Secrets (Supabase → Edge Functions → Secrets):
//   MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET   Azure app with Mail.Send (application)
//   MAIL_FROM                                      e.g. yacoub@mohamedyacoub.com
import { createClient } from "npm:@supabase/supabase-js@2";

const OPT_OUT = `If this isn't relevant, just reply "no" and I won't follow up.`;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`Missing secret ${k}`);
  return v;
};

// Same layout as clBody() in assets/clients.js, plus the opt-out line if an edit removed it.
export function buildBody(body: string, signature: string, address: string) {
  let out = body.trim();
  if (!out.includes(OPT_OUT)) out += `\n\n${OPT_OUT}`;
  const sig = signature.trim(), addr = address.trim();
  if (sig && !out.includes(sig.split("\n")[0])) out += `\n\n${sig}`;
  if (addr && !out.includes(addr)) out += `\n${addr}`;
  return out;
}

async function graphToken() {
  const res = await fetch(`https://login.microsoftonline.com/${env("MS_TENANT_ID")}/oauth2/v2.0/token`, {
    method: "POST",
    body: new URLSearchParams({
      client_id: env("MS_CLIENT_ID"),
      client_secret: env("MS_CLIENT_SECRET"),
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Microsoft sign-in failed: ${data.error_description || data.error || res.status}`);
  return data.access_token as string;
}

async function sendMail(token: string, from: string, to: string, subject: string, content: string) {
  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(from)}/sendMail`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        subject,
        body: { contentType: "Text", content },
        toRecipients: [{ emailAddress: { address: to } }],
      },
      saveToSentItems: true,
    }),
  });
  if (res.status !== 202) throw new Error(`Outlook refused the email (${res.status}): ${(await res.text()).slice(0, 300)}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = env("SUPABASE_URL");
    // 1. Only a signed-in dashboard admin may send.
    const caller = createClient(url, env("SUPABASE_ANON_KEY"), {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: isAdmin, error: adminErr } = await caller.rpc("is_admin");
    if (adminErr || !isAdmin) return json({ error: "Not allowed" }, 403);

    const db = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"));
    const { data: prof } = await db.from("agent_profile").select("data").eq("id", 1).maybeSingle();
    const profile = prof?.data ?? {};
    // US commercial email (CAN-SPAM) needs a postal address in every message.
    if (!String(profile.mailing_address ?? "").trim())
      return json({ error: "Add your mailing address in Business profile before sending." }, 400);

    const { data: rows, error } = await db.from("outreach")
      .select("id, subject, body, step, prospect_id, prospects(id, email, status, company)")
      .eq("status", "approved").eq("channel", "email").order("approved_at").limit(25);
    if (error) throw error;
    if (!rows?.length) return json({ sent: 0, failed: 0, results: [] });

    const token = await graphToken();
    const from = env("MAIL_FROM");
    const results: { id: string; company?: string; ok: boolean; error?: string }[] = [];

    for (const o of rows) {
      // deno-lint-ignore no-explicit-any
      const p: any = o.prospects;
      const t = new Date().toISOString();
      // Claim the row first so a double click can never send the same email twice.
      const { data: claimed } = await db.from("outreach")
        .update({ status: "sent", sent_at: t, error: null })
        .eq("id", o.id).eq("status", "approved").select("id");
      if (!claimed?.length) continue;
      try {
        if (!p?.email) throw new Error("The prospect has no email address.");
        // Only open leads get mail: a reply ("no" included) moves the lead out of new/contacted and stops every follow-up.
        if (!["new", "contacted"].includes(p.status)) throw new Error(`The prospect is marked ${p.status}.`);
        if (!o.subject?.trim()) throw new Error("The email has no subject.");
        await sendMail(token, from, p.email, o.subject, buildBody(o.body, profile.signature ?? "", profile.mailing_address));
        await db.from("prospects").update({
          status: p.status === "new" ? "contacted" : p.status, last_contact_at: t, updated_at: t,
        }).eq("id", p.id);
        results.push({ id: o.id, company: p.company, ok: true });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await db.from("outreach").update({ status: "failed", sent_at: null, error: msg }).eq("id", o.id);
        results.push({ id: o.id, company: p?.company, ok: false, error: msg });
      }
    }
    return json({ sent: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
