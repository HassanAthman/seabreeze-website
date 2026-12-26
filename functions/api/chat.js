// POST /api/chat  (Cloudflare Pages Function): the "Ask us" chat on every page (public/chat.js).
//
//   { text }                          a typed question -> { reply, links, ask, ... }
//   { pick: "PRICE" }                 a tapped button  -> the same
//   { message, phone, name, line, intent }   "leave us a message": opens a support ticket (channel
//                                     WEBSITE), shown on Home > Support tickets in CBriz and emailed to the office.
//   every body also: { lang, website (honeypot) }
//
// Answers come from ../lib/chat-answers.js first, then from the answers approved on the CBriz desk.
// The end date of a line is asked from /api/check-expiry by the page itself, with its own limits.
// Each question is one row in website_chat (created here if missing). The words are kept only when
// we had no answer, without phone numbers, so they can be reviewed under Client Questions in CBriz.
import { airtelIdentifier } from "./check-expiry.js";
import { detect, language, lineIn, answerFor, customAnswer, categoryOf, whenWeAnswer, INTENTS } from "../lib/chat-answers.js";

const MAX_QUESTIONS_PER_DAY = 60, MAX_MESSAGES_PER_DAY = 3;

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
const clean = (v, max) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

const ERR = {
  en: { phone: "Please type a Kenyan phone number, e.g. 0712 345 678.", message: "Please tell us how we can help.", many: "We have your messages from today. We will answer them, no need to send again. For anything urgent, email support@seabreezedata.co.ke.", fail: "Sorry, that did not go through. Please try again, or email support@seabreezedata.co.ke." },
  sw: { phone: "Tafadhali andika namba ya simu ya Kenya, mfano 0712 345 678.", message: "Tafadhali tuambie tukusaidie vipi.", many: "Tumepata ujumbe wako wa leo. Tutaujibu, huhitaji kutuma tena. Kwa jambo la haraka, tuma email support@seabreezedata.co.ke.", fail: "Samahani, haikutumwa. Jaribu tena, au tuma email support@seabreezedata.co.ke." },
  it: { phone: "Scrivi un numero di telefono keniano, es. 0712 345 678.", message: "Dicci come possiamo aiutarti.", many: "Abbiamo ricevuto i tuoi messaggi di oggi. Risponderemo, non serve inviarli di nuovo. Per urgenze scrivi a support@seabreezedata.co.ke.", fail: "Spiacenti, non è stato inviato. Riprova, oppure scrivi a support@seabreezedata.co.ke." }
};
const SAVED = {
  en: (no) => `Thank you, we have your message. Your ticket is ${no}.`,
  sw: (no) => `Asante, tumepata ujumbe wako. Tiketi yako ni ${no}.`,
  it: (no) => `Grazie, abbiamo ricevuto il tuo messaggio. Il tuo ticket è ${no}.`
};

// 07.., 01.., 2547.., +2541.., 7.. -> 2547XXXXXXXX. Any 07/01 prefix is real, 0185 included.
export function kenyanPhone(value) {
  const d = String(value ?? "").replace(/\D/g, "");
  const m = /^(?:254|0)?([17]\d{8})$/.exec(d);
  return m ? "254" + m[1] : null;
}
export const hideNumbers = (s) => s.replace(/[Aa]?\+?\d[\d\s-]{5,}\d/g, "[number]");

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const TABLE = `CREATE TABLE IF NOT EXISTS website_chat (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_hash TEXT NOT NULL,
  intent TEXT NOT NULL,
  question TEXT,
  language TEXT,
  ticket_id INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`;
const log = (db, hash, intent, question, lang, ticket) => db.prepare("INSERT INTO website_chat (client_hash, intent, question, language, ticket_id) VALUES (?1, ?2, ?3, ?4, ?5)")
  .bind(hash, intent, question, lang, ticket).run();

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { b = null; }
  if (!b || typeof b !== "object" || b.website) return reply(400, { error: ERR.en.fail });
  const page = ["sw", "it"].includes(b.lang) ? b.lang : "en";
  const db = env.DB, leaving = b.message !== undefined;

  let used = { questions: 0, messages: 0 }, hash = "";
  try {
    hash = await sha256Hex(`${request.headers.get("CF-Connecting-IP") || "unknown"}|${new Date().toISOString().slice(0, 10)}|chat`);
    await db.prepare(TABLE).run();
    await db.prepare("CREATE INDEX IF NOT EXISTS idx_website_chat_client ON website_chat(client_hash, created_at)").run();
    used = await db.prepare("SELECT COUNT(*) questions, COUNT(ticket_id) messages FROM website_chat WHERE client_hash = ?1").bind(hash).first();
  } catch (e) {
    // The answers need no database, so a question is still answered. A message is not: it must be saved.
    console.error("chat log failed", String(e));
    if (leaving) return reply(503, { error: ERR[page].fail });
  }
  if (leaving) return leave(db, b, page, hash, used);
  if (Number(used.questions) >= MAX_QUESTIONS_PER_DAY) return reply(429, { error: ERR[page].many });

  const text = clean(b.text, 300), picked = INTENTS.includes(b.pick) ? b.pick : null;
  const lang = picked ? page : language(text, page);
  let intent = picked || detect(text), out = null;
  if (intent === "UNKNOWN") {
    // Just a 5G number: they want its end date.
    if (airtelIdentifier(text)) intent = "EXPIRY";
    else try {
      const rules = (await db.prepare("SELECT id, keywords, answer_en, answer_sw FROM auto_reply_custom WHERE status = 'APPROVED' ORDER BY id").all()).results;
      const r = customAnswer(rules, text);
      if (r) { intent = "CUSTOM"; out = { ...answerFor("UNKNOWN", lang), intent, reply: (lang === "sw" && r.answer_sw) || r.answer_en, ask: null, leave: true }; }
    } catch (e) { console.error("chat custom answers failed", String(e)); }
  }
  out = out || answerFor(intent, lang);
  if (out.ask === "line") {
    const line = lineIn(text);
    if (line && airtelIdentifier(line)) out.line = line;   // already typed: the page checks it straight away
  }
  try { await log(db, hash, intent, intent === "UNKNOWN" ? hideNumbers(text) : null, lang, null); } catch (e) { console.error("chat log failed", String(e)); }
  return reply(200, { ok: true, ...out });
}

async function leave(db, b, lang, hash, used) {
  const e = ERR[lang], phone = kenyanPhone(b.phone), message = clean(b.message, 500), name = clean(b.name, 60) || null;
  if (message.length < 2) return reply(400, { error: e.message, field: "message" });
  if (!phone) return reply(400, { error: e.phone, field: "phone" });
  if (Number(used.messages) >= MAX_MESSAGES_PER_DAY) return reply(429, { error: e.many });
  const ident = airtelIdentifier(clean(b.line, 30)), key = ident?.key;
  const line = ident ? (ident.kind === "NUMERIC" ? "0" + key : key) : "";
  const category = categoryOf(b.intent), p9 = phone.slice(-9);
  try {
    // Which client it is: by the 5G line they checked, else by their phone. Only the office sees this.
    const live = `c.customer_status IN ('ACTIVE','INACTIVE','UNVERIFIED')`, order = `ORDER BY CASE c.customer_status WHEN 'ACTIVE' THEN 0 WHEN 'INACTIVE' THEN 1 ELSE 2 END, c.id DESC LIMIT 1`;
    const c = key
      ? await db.prepare(`SELECT c.id FROM customers c WHERE ${live} AND (TRIM(c.airtel_msisdn) IN (?1, '0'||?1, '254'||?1, '+254'||?1) OR UPPER(TRIM(c.airtel_account)) IN (?1, '0'||?1, '254'||?1)) ${order}`).bind(key).first()
      : await db.prepare(`SELECT c.id FROM customers c WHERE ${live} AND (TRIM(c.primary_phone) IN (?1, '0'||?1, '254'||?1, '+254'||?1)
          OR c.id IN (SELECT cc.customer_id FROM customer_contacts cc WHERE cc.phone IN (?1, '0'||?1, '254'||?1, '+254'||?1))) ${order}`).bind(p9).first();
    const r = await db.prepare(`INSERT INTO support_tickets (customer_id, contact_name, contact_phone, category, priority, channel, subject, detail, status) VALUES (?1, ?2, ?3, ?4, ?5, 'WEBSITE', ?6, ?7, 'OPEN')`)
      .bind(c?.id ?? null, name, phone, category, ["NO_INTERNET", "RENEWAL_NOT_LOADED"].includes(category) ? "HIGH" : "NORMAL", line ? `Website, 5G ${line}` : "Website question", message).run();
    const id = r.meta.last_row_id;
    // CBriz (website-answers.js) knows a chat message by this note.
    await db.prepare("INSERT INTO support_ticket_events (ticket_id, new_status, note) VALUES (?1, 'OPEN', 'Asked in the website chat')").bind(id).run();
    await log(db, hash, "MESSAGE", null, lang, id).catch((x) => console.error("chat log failed", String(x)));   // saved already: never ask them to send it twice
    return reply(201, { ok: true, reply: `${SAVED[lang]("T" + String(id).padStart(5, "0"))} ${whenWeAnswer(lang)}` });
  } catch (err) {
    console.error("chat message failed", String(err));
    return reply(500, { error: e.fail });
  }
}
