// POST /api/expiry-feedback  (Cloudflare Pages Function)
// The small chat on /support/check-expiry/ (Hassan 23 Dec 2026): after the expiry answer the page
// asks which town the 5G is used in, and "Is there anything we can do to make your internet
// better?". Each answer is posted here as it is given:
//   town  goes on the phone number the visitor just left (website_client_updates), and from there
//         to the client when Airtel confirms the line (cbriz-dashboard functions/_lib/site-catch.js);
//   help  opens a support ticket (channel WEBSITE), shown on Home > Support tickets in CBriz. What
//         they write next is added to the same ticket. CBriz emails it to the office a few minutes later
//         (workers/cbriz-sms-sender/website-answers.js there), so no alert SMS is sent.
// Only for a line that was checked on the page in the last hour. Nothing about a client is returned,
// only whether we have a number to reach them on.
//
// Body: { line, town, help, text, lang, website (honeypot) }
import { airtelIdentifier } from "./check-expiry.js";

// answer -> [ticket category in CBriz, what the office reads]
export const HELP = {
  slow: ["SLOW", "The internet is slow"],
  drops: ["SLOW", "The internet keeps dropping"],
  reach: ["OTHER", "WiFi does not reach the whole house"],
  off: ["NO_INTERNET", "No internet now"],
  other: ["OTHER", "Something else"]
};
const MAX_TICKETS_PER_LINE = 2;   // a day

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const text = (v, max) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { b = null; }
  const ident = airtelIdentifier(text(b?.line, 30));
  if (!ident || b.website) return reply(400, { error: "line" });
  if (!env.DB) return reply(503, { error: "busy" });
  const db = env.DB, key = ident.key, line = ident.kind === "NUMERIC" ? "0" + key : key;
  try {
    if (!await db.prepare(`SELECT 1 FROM website_expiry_checks WHERE line_key = ?1 AND created_at >= datetime('now','-1 hour') LIMIT 1`).bind(key).first())
      return reply(409, { error: "check the line first" });
    const town = text(b.town, 60);
    if (town) await db.prepare(`UPDATE website_client_updates SET client_note = ?1 WHERE line_key = ?2 AND status = 'PENDING' AND created_at >= datetime('now','-1 hour')`)
      .bind(`Town: ${town}`, key).run();
    if (!Object.hasOwn(HELP, b.help)) return reply(200, { ok: true });

    const [category, what] = HELP[b.help], said = text(b.text, 500);
    const detail = said ? `${what}: ${said}` : what;
    const subject = `Website, 5G ${line}`;
    const c = await db.prepare(`SELECT c.id, COALESCE((SELECT cc.phone FROM customer_contacts cc WHERE cc.customer_id = c.id AND TRIM(COALESCE(cc.phone,'')) <> '' ORDER BY cc.is_primary DESC LIMIT 1), NULLIF(TRIM(c.primary_phone),'')) phone
      FROM customers c WHERE c.customer_status IN ('ACTIVE','INACTIVE','UNVERIFIED')
        AND (TRIM(c.airtel_msisdn) IN (?1, '0'||?1, '254'||?1, '+254'||?1) OR UPPER(TRIM(c.airtel_account)) IN (?1, '0'||?1, '254'||?1))
      ORDER BY CASE c.customer_status WHEN 'ACTIVE' THEN 0 WHEN 'INACTIVE' THEN 1 ELSE 2 END, c.id DESC LIMIT 1`).bind(key).first();
    const left = await db.prepare(`SELECT contact_phone FROM website_client_updates WHERE line_key = ?1 AND status = 'PENDING' ORDER BY id DESC LIMIT 1`).bind(key).first();
    const phone = left?.contact_phone || c?.phone || null;

    const open = await db.prepare(`SELECT id FROM support_tickets WHERE channel = 'WEBSITE' AND subject = ?1 AND status = 'OPEN' AND created_at >= datetime('now','-1 hour') ORDER BY id DESC LIMIT 1`).bind(subject).first();
    if (open) {
      await db.prepare(`UPDATE support_tickets SET category = ?1, detail = ?2, contact_phone = COALESCE(?3, contact_phone), updated_at = CURRENT_TIMESTAMP WHERE id = ?4`)
        .bind(category, detail, phone, open.id).run();
      return reply(200, { ok: true, reachable: !!phone });
    }
    const today = await db.prepare(`SELECT COUNT(*) n FROM support_tickets WHERE channel = 'WEBSITE' AND subject = ?1 AND created_at >= datetime('now','-1 day')`).bind(subject).first();
    if (Number(today?.n) >= MAX_TICKETS_PER_LINE) return reply(200, { ok: true, reachable: !!phone });
    const r = await db.prepare(`INSERT INTO support_tickets (customer_id, contact_phone, category, priority, channel, subject, detail, status) VALUES (?1, ?2, ?3, ?4, 'WEBSITE', ?5, ?6, 'OPEN')`)
      .bind(c?.id ?? null, phone, category, category === "NO_INTERNET" ? "HIGH" : "NORMAL", subject, detail).run();
    await db.prepare(`INSERT INTO support_ticket_events (ticket_id, new_status, note) VALUES (?1, 'OPEN', 'Said on the website after an expiry check')`).bind(r.meta.last_row_id).run();
    return reply(201, { ok: true, reachable: !!phone });
  } catch (e) {
    console.error("expiry-feedback failed", String(e));
    return reply(500, { error: "failed" });
  }
}
