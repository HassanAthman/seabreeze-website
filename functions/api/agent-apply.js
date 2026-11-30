// POST /api/agent-apply  (Cloudflare Pages Function)
// "Become a sales agent" form on /we-are-hiring/ (Hassan 30 Nov: the more agents
// we get, the more clients we can have). Saves the applicant in the CBriz agents
// list (table sales_agents) with status APPLIED and the app switched off, so
// nothing is open to them until the office sets them ACTIVE on CBriz > Agents.
// Also queues a short alert SMS to staff through sms_outbox (sent by
// cbriz-sms-sender between 08:00 and 20:00 Kenya time).
//
// Body: { name, phone, county, town, role, experience, lang, website (honeypot) }

import { normalizeKenyanPhone } from "./get-5g.js";

const DEFAULT_ALERT_PHONES = "254734782203,254782998842";
const ROLES = { "5G": "Airtel 5G sales agent", SIM: "Airtel SIM card sales agent (Outspan)", BOTH: "Both 5G and SIM card sales" };
const MAX_PER_HOUR = 20;

const MSG = {
  en: { ok: "Thank you! We have your application. Our team will call you within 2 working days.",
        dup: "We already have your number. Our team will call you. To speed things up, WhatsApp 0734 782 203.",
        name: "Please enter your full name.", phone: "Please enter a valid Kenyan phone number, e.g. 0712 345 678.",
        where: "Please enter your county and town.", busy: "We are receiving many applications right now. Please try again in an hour or WhatsApp 0734 782 203.",
        fail: "Sorry, that did not save. Please try again or WhatsApp 0734 782 203." },
  sw: { ok: "Asante! Tumepokea ombi lako. Timu yetu itakupigia ndani ya siku 2 za kazi.",
        dup: "Tayari tuna namba yako. Timu yetu itakupigia. Kwa haraka zaidi, tuma WhatsApp 0734 782 203.",
        name: "Tafadhali andika jina lako kamili.", phone: "Tafadhali andika namba sahihi ya simu ya Kenya, mfano 0712 345 678.",
        where: "Tafadhali andika kaunti na mji wako.", busy: "Tunapokea maombi mengi sasa hivi. Tafadhali jaribu tena baada ya saa moja au tuma WhatsApp 0734 782 203.",
        fail: "Samahani, haikuhifadhiwa. Tafadhali jaribu tena au tuma WhatsApp 0734 782 203." },
  it: { ok: "Grazie! Abbiamo ricevuto la tua candidatura. Il nostro team ti chiamerà entro 2 giorni lavorativi.",
        dup: "Abbiamo già il tuo numero. Il nostro team ti chiamerà. Per fare prima, scrivi su WhatsApp al 0734 782 203.",
        name: "Inserisci il tuo nome completo.", phone: "Inserisci un numero di telefono keniota valido, es. 0712 345 678.",
        where: "Inserisci la tua contea e la tua città.", busy: "Stiamo ricevendo molte candidature. Riprova tra un'ora o scrivi su WhatsApp al 0734 782 203.",
        fail: "Spiacenti, non è stato salvato. Riprova o scrivi su WhatsApp al 0734 782 203." }
};

function reply(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
const text = (v, max) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return reply(400, { error: MSG.en.fail }); }
  const t = MSG[b.lang] || MSG.en;
  if (b.website) return reply(200, { ok: true, message: t.ok });   // honeypot

  const name = text(b.name, 80), county = text(b.county, 60), town = text(b.town, 80);
  const phone = normalizeKenyanPhone(b.phone);
  const role = ROLES[b.role] ? b.role : "5G";
  const experience = text(b.experience, 300);
  if (name.length < 3) return reply(400, { error: t.name });
  if (!phone) return reply(400, { error: t.phone });
  if (!county || !town) return reply(400, { error: t.where });
  if (!env.DB) return reply(503, { error: t.fail });

  try {
    const known = await env.DB.prepare(
      "SELECT id FROM sales_agents WHERE substr(replace(replace(COALESCE(phone,''),' ',''),'+',''),-9) = ?1 LIMIT 1"
    ).bind(phone.slice(-9)).first();
    if (known) return reply(200, { ok: true, existing: true, message: t.dup });

    const recent = await env.DB.prepare(
      "SELECT COUNT(*) n FROM sales_agents WHERE status = 'APPLIED' AND created_at >= datetime('now','-1 hour')"
    ).first();
    if (Number(recent?.n) >= MAX_PER_HOUR) return reply(429, { error: t.busy });

    const notes = `Website application ${new Date().toISOString().slice(0, 10)}. Role: ${ROLES[role]}.` +
      (experience ? ` Experience: ${experience}` : "");
    await env.DB.prepare(
      `INSERT INTO sales_agents (agent_name, phone, status, app_enabled, location, notes)
       VALUES (?1, ?2, 'APPLIED', 0, ?3, ?4)`
    ).bind(name, phone, `${town}, ${county}`, notes).run();

    // Staff alert. Never block the applicant on it.
    const alertText = `New agent application: ${name}, 0${phone.slice(3)}, ${town}, ${county}. ${ROLES[role]}. Call them, then open CBriz > Agents.`;
    const phones = String(env.LEAD_ALERT_PHONES || DEFAULT_ALERT_PHONES).split(",").map((p) => normalizeKenyanPhone(p)).filter(Boolean);
    for (const p of phones) {
      try {
        await env.DB.prepare("INSERT INTO sms_outbox (phone, message, purpose, requested_by) VALUES (?1, ?2, 'STAFF_ALERT', 'website:agent-apply')")
          .bind(p, alertText.slice(0, 300)).run();
      } catch (e) { console.error("Agent alert not queued", String(e)); }
    }
    return reply(201, { ok: true, message: t.ok });
  } catch (e) {
    console.error("agent-apply failed", String(e));
    return reply(500, { error: t.fail });
  }
}
