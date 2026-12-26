// POST /api/check-expiry  (Cloudflare Pages Function)
// A client types their Airtel 5G line number (router number, or an old
// A000xxxxxx account) on /support/check-expiry/ and sees when their plan ends.
//
// Privacy (same rule as the SMS bot, Hassan 29 Nov 2026): someone who only
// knows the line number gets the expiry date and nothing else. No name, phone,
// payments or amounts are ever returned here.
//
// The date is CBriz's effective expiry, the same as the dashboard (cbriz-dashboard
// functions/_lib/winback.js EXPIRY): Airtel's renewal SMS, or a date staff checked
// on *201# / MyAirtel, wins outright (Hassan 18 Dec: the Airtel SMS is the source
// of truth). Otherwise it is worked out from the last paybill payment, and the
// page says so.
//
// A line we do not have (Hassan 23 Dec: "a catch for new-paybill payers") is logged as not_found.
// CBriz puts it on top of Today's Airtel checks (functions/_lib/site-catch.js there), staff dial it
// once and Airtel's reply saves it as a client, so the next check here gives the date. The page then
// asks for one phone number to reach them on (ask: true), also for a client with no phone on record.
//
// Limits: 15 checks per visitor and 8 per line per day, so the list of clients
// cannot be read off by trying numbers. Each check is logged in
// website_expiry_checks (created here if missing; no migration needed).
//
// Body: { line, lang, website (honeypot) }

const MAX_PER_CLIENT_PER_DAY = 15;
const MAX_PER_LINE_PER_DAY = 8;
const PAYBILL = "4129691";
const WA = "0734 782 203";

function reply(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }
  });
}

// Same rule as CBriz and /api/update-details: a 5G line is the same with or
// without +254, 254 or the leading 0; an old account is the same with any zero
// padding or a small a. Without the A it must start with 00.
export function airtelIdentifier(value) {
  const raw = String(value ?? "").trim().toUpperCase().replace(/[\s+().-]/g, "");
  if (/^A\d+$/.test(raw)) {
    const sig = raw.slice(1).replace(/^0+/, "");
    return sig && sig.length <= 9 ? { kind: "ACCOUNT", key: "A" + sig.padStart(9, "0") } : null;
  }
  if (!/^\d+$/.test(raw)) return null;
  if (/^2540?[17]\d{8}$/.test(raw)) return { kind: "NUMERIC", key: raw.slice(-9) };
  if (/^0[17]\d{8}$/.test(raw)) return { kind: "NUMERIC", key: raw.slice(1) };
  if (/^[17]\d{8}$/.test(raw)) return { kind: "NUMERIC", key: raw };
  const sig = raw.replace(/^0+/, "");
  if (raw.startsWith("00") && raw.length <= 10 && sig && sig.length <= 9)
    return { kind: "ACCOUNT", key: "A" + sig.padStart(9, "0") };
  return null;
}

// ---- effective expiry (copy of cbriz-dashboard functions/_lib/winback.js) ----
// renewal_secured = paid ahead within 25 days of the stored date: one more period.
const STORED = `(CASE WHEN COALESCE(c.renewal_secured,0)=1
  AND c.renewal_secured_date >= date(substr(c.next_renewal_date,1,10),'-25 days')
  THEN date(substr(c.next_renewal_date,1,10),'+30 days') ELSE substr(c.next_renewal_date,1,10) END)`;
// Payment day is day 1: 30 days (+29), 90 days (+89, 5,399+), 180 days (+179, 9,999+).
const PAID_THROUGH = `(SELECT MAX(date(substr(p.trans_time,1,4)||'-'||substr(p.trans_time,5,2)||'-'||substr(p.trans_time,7,2),
    CASE WHEN p.trans_amount >= 9999 THEN '+179 days' WHEN p.trans_amount >= 5399 THEN '+89 days' ELSE '+29 days' END))
  FROM mpesa_payments p WHERE p.customer_id=c.id AND p.processing_status IN ('MATCHED','EARLY_RENEWAL','NEW_CUSTOMER')
    AND p.trans_amount >= 1800)`;
const EXACT = `(c.renewal_date_source IN ('STAFF_201_CHECK','STAFF_KNOWN_DATE','AGENT_REPORTED') OR c.renewal_date_source LIKE 'AIRTEL_SMS%')`;
const EXPIRY = `(CASE WHEN ${EXACT} AND date(substr(c.next_renewal_date,1,10)) IS NOT NULL
  THEN substr(c.next_renewal_date,1,10)
  ELSE NULLIF(MAX(COALESCE(${STORED},''), COALESCE(${PAID_THROUGH},'')),'') END)`;

// Airtel showed no plan at the last check (CBriz ussd-check.js markNotActive).
const NO_PLAN = `(c.customer_status = 'INACTIVE' AND COALESCE(c.reminders_pause_reason,'') LIKE 'NO_PLAN%')`;
const NO_PHONE = `(TRIM(COALESCE(c.primary_phone,'')) = '' AND NOT EXISTS (SELECT 1 FROM customer_contacts cc WHERE cc.customer_id = c.id AND TRIM(COALESCE(cc.phone,'')) <> ''))`;

// Paid ahead (copy of PAID_AHEAD in cbriz-dashboard workers/cbriz-sms-sender/expiry-sql.js, Hassan
// 23 Dec): the client paid for several months and we renew with Airtel one month at a time. Airtel's
// date is then only the end of this month, so the page shows no date and never asks for a payment.
const PAID_AHEAD = `(EXISTS (SELECT 1 FROM owner_notes n WHERE n.customer_id = c.id AND n.kind = 'PREPAID_OWED'
    AND n.status = 'OPEN' AND n.owed_loads > 0)
  OR EXISTS (SELECT 1 FROM mpesa_payments pa WHERE pa.customer_id = c.id AND pa.processing_status IN ('MATCHED','EARLY_RENEWAL','NEW_CUSTOMER')
    AND (pa.trans_amount BETWEEN 5299 AND 5500 OR pa.trans_amount BETWEEN 9899 AND 10100 OR pa.trans_amount BETWEEN 7999 AND 8200 OR pa.trans_amount BETWEEN 14899 AND 15100)
    AND date(substr(pa.calculated_next_renewal,1,10)) > date(substr(c.next_renewal_date,1,10),'+5 days')))`;

const NINE = (col) => `substr(replace(replace(replace(COALESCE(${col},''),' ',''),'+',''),'-',''),-9)`;
// Same match as the SMS bot (cbriz-sms-sender auto-reply.js customerForIdentifier).
const MATCH_NUMERIC = `((${NINE("c.airtel_msisdn")} = ?1 AND length(replace(replace(COALESCE(c.airtel_msisdn,''),' ',''),'+','')) >= 9)
   OR (${NINE("c.airtel_account")} = ?1 AND upper(COALESCE(c.airtel_account,'')) NOT GLOB 'A*'))`;
const MATCH_ACCOUNT = `(upper(COALESCE(c.airtel_account,'')) GLOB '*[0-9]*' AND (upper(c.airtel_account) GLOB 'A*' OR c.airtel_account GLOB '00*')
   AND ltrim(replace(upper(trim(c.airtel_account)),'A',''),'0') = ?1)`;

export function lookupSql(kind) {
  return `SELECT ${EXPIRY} AS expiry, CASE WHEN ${EXACT} THEN 1 ELSE 0 END AS exact, ${PAID_AHEAD} AS paid_ahead, ${NO_PLAN} AS no_plan, ${NO_PHONE} AS no_phone
    FROM customers c
    WHERE c.customer_status IN ('ACTIVE','INACTIVE','UNVERIFIED') AND ${kind === "NUMERIC" ? MATCH_NUMERIC : MATCH_ACCOUNT}
    ORDER BY CASE c.customer_status WHEN 'ACTIVE' THEN 0 WHEN 'INACTIVE' THEN 1 ELSE 2 END, c.id DESC
    LIMIT 1`;
}

const nairobiToday = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const dayDiff = (a, b) => Math.round((Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 86400e3);
const LOCALE = { en: "en-GB", sw: "sw-KE", it: "it-IT" };
const pretty = (day, lang) => new Date(day + "T12:00:00Z").toLocaleDateString(LOCALE[lang] || "en-GB",
  { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const MSG = {
  en: {
    line: "Please enter your Airtel 5G line number (the number of your router), e.g. 0712 345 678.",
    busy: `Sorry, this is not available right now. Please SMS EXPIRY to ${WA}.`,
    many: `You have checked many times today. Please SMS EXPIRY to ${WA} instead.`,
    fail: `Sorry, something went wrong. Please try again or SMS EXPIRY to ${WA}.`,
    notFound: (l) => `We could not find ${l}. We only hold lines that pay through Seabreeze, not all Airtel clients. Check the number on your router or on your M-Pesa message, or tap Ask us and leave us a message.`,
    checking: (l) => `Welcome! ${l} is new to us, so we will ask Airtel when your plan ends. Please check here again tomorrow and the date should be ready for you.`,
    routerNo: "Did you type your own phone number by mistake? No problem, just try again with the number of the SIM in your router.",
    noPlan: (l) => `Airtel shows no plan on ${l} now.`,
    unknown: (l) => `We do not have the end date for ${l} yet. We will check it with Airtel, so please look here again tomorrow, or tap Ask us and leave us a message.`,
    active: (l, d) => `Your Airtel 5G ${l} is active until ${d}, 11:59 PM.`,
    ahead: (l) => `Your Airtel 5G ${l} is active and your paid months continue. You do not need to pay anything now.`,
    aheadLate: (l) => `Your Airtel 5G ${l} is already paid for and is being renewed. You do not need to pay anything now. No internet? Tap Ask us.`,
    today: (l) => `Your Airtel 5G ${l} ends today at 11:59 PM.`,
    expired: (l, d) => `Your Airtel 5G ${l} ended on ${d}.`,
    left: (n) => (n === 1 ? "1 day left." : `${n} days left.`),
    early: "Renew early, you do not lose any days.",
    renew: (l) => `Pay with M-Pesa: Paybill ${PAYBILL}, Account ${l}. No internet needed.`,
    estimate: "This date comes from your last payment. The SMS from Airtel after we load your plan has the exact date."
  },
  sw: {
    line: "Tafadhali andika namba ya laini yako ya Airtel 5G (namba ya router yako), mfano 0712 345 678.",
    busy: `Samahani, huduma hii haipatikani sasa. Tuma SMS EXPIRY kwa ${WA}.`,
    many: `Umeangalia mara nyingi leo. Tafadhali tuma SMS EXPIRY kwa ${WA}.`,
    fail: `Samahani, kuna tatizo. Jaribu tena au tuma SMS EXPIRY kwa ${WA}.`,
    notFound: (l) => `Hatukupata ${l}. Tuna rekodi za wanaolipia kupitia Seabreeze tu, si wateja wote wa Airtel. Angalia namba kwenye router yako au kwenye ujumbe wa M-Pesa, au bonyeza Uliza utuachie ujumbe.`,
    checking: (l) => `Karibu! ${l} ni mpya kwetu, kwa hivyo tutauliza Airtel kifurushi chako kinaisha lini. Tafadhali angalia hapa tena kesho, tarehe inapaswa kuwa tayari.`,
    routerNo: "Umeandika namba ya simu yako kwa bahati mbaya? Hakuna shida, jaribu tena na namba ya laini iliyo ndani ya router yako.",
    noPlan: (l) => `Airtel inaonyesha ${l} haina kifurushi kwa sasa.`,
    unknown: (l) => `Bado hatuna tarehe ya mwisho ya ${l}. Tutaiangalia kwa Airtel, tafadhali angalia hapa tena kesho, au bonyeza Uliza utuachie ujumbe.`,
    active: (l, d) => `Airtel 5G yako ${l} inafanya kazi hadi ${d}, saa 5:59 usiku.`,
    ahead: (l) => `Airtel 5G yako ${l} inafanya kazi na miezi uliyolipia inaendelea. Huhitaji kulipa chochote sasa.`,
    aheadLate: (l) => `Airtel 5G yako ${l} imeshalipiwa na inawekwa upya. Huhitaji kulipa chochote sasa. Hakuna internet? Bonyeza Uliza.`,
    today: (l) => `Airtel 5G yako ${l} inaisha leo saa 5:59 usiku.`,
    expired: (l, d) => `Airtel 5G yako ${l} iliisha ${d}.`,
    left: (n) => (n === 1 ? "Imebaki siku 1." : `Zimebaki siku ${n}.`),
    early: "Lipia mapema, hupotezi siku.",
    renew: (l) => `Lipa kwa M-Pesa: Paybill ${PAYBILL}, Akaunti ${l}. Huhitaji internet.`,
    estimate: "Tarehe hii inatokana na malipo yako ya mwisho. SMS ya Airtel baada ya kuweka kifurushi ina tarehe kamili."
  },
  it: {
    line: "Inserisci il numero della tua linea Airtel 5G (il numero del router), es. 0712 345 678.",
    busy: `Spiacenti, il servizio non è disponibile ora. Invia un SMS con EXPIRY al ${WA}.`,
    many: `Hai controllato molte volte oggi. Invia un SMS con EXPIRY al ${WA}.`,
    fail: `Spiacenti, qualcosa è andato storto. Riprova o invia un SMS con EXPIRY al ${WA}.`,
    notFound: (l) => `Non abbiamo trovato ${l}. Abbiamo solo le linee che pagano tramite Seabreeze, non tutti i clienti Airtel. Controlla il numero sul router o nel messaggio M-Pesa, oppure tocca Chiedi e lasciaci un messaggio.`,
    checking: (l) => `Benvenuto da noi! ${l} è una linea nuova per noi, quindi chiederemo ad Airtel quando scade il tuo piano. Ricontrolla qui domani: la data dovrebbe essere pronta.`,
    routerNo: "Hai inserito per sbaglio il tuo numero di telefono? Nessun problema, riprova con il numero della SIM nel router.",
    noPlan: (l) => `Airtel non mostra nessun piano attivo su ${l}.`,
    unknown: (l) => `Non abbiamo ancora la data di scadenza di ${l}. La verificheremo con Airtel: ricontrolla qui domani, oppure tocca Chiedi e lasciaci un messaggio.`,
    active: (l, d) => `Il tuo Airtel 5G ${l} è attivo fino a ${d}, ore 23:59.`,
    ahead: (l) => `Il tuo Airtel 5G ${l} è attivo e i mesi già pagati continuano. Non devi pagare nulla ora.`,
    aheadLate: (l) => `Il tuo Airtel 5G ${l} è già pagato ed è in fase di rinnovo. Non devi pagare nulla ora. Niente internet? Tocca Chiedi.`,
    today: (l) => `Il tuo Airtel 5G ${l} scade oggi alle 23:59.`,
    expired: (l, d) => `Il tuo Airtel 5G ${l} è scaduto il ${d}.`,
    left: (n) => (n === 1 ? "Manca 1 giorno." : `Mancano ${n} giorni.`),
    early: "Rinnova in anticipo, non perdi giorni.",
    renew: (l) => `Paga con M-Pesa: Paybill ${PAYBILL}, Conto ${l}. Non serve internet.`,
    estimate: "Questa data deriva dal tuo ultimo pagamento. L'SMS di Airtel dopo la ricarica riporta la data esatta."
  }
};

// Builds the answer from the looked-up row (null = not found; notFiveG = staff dialled it and
// Airtel does not know it). Pure, for tests.
export function answer(row, ident, lang = "en", today = nairobiToday(), notFiveG = false) {
  const m = MSG[lang] || MSG.en;
  const line = ident.kind === "NUMERIC" ? "0" + ident.key : ident.key;
  if (!row) return notFiveG ? { status: "not_found", line, message: m.notFound(line) }
    : { status: "not_found", line, message: m.checking(line), note: m.routerNo, ask: true };
  const out = dated(row, line, m, lang, today);
  return Number(row.no_phone) === 1 ? { ...out, ask: true } : out;
}

function dated(row, line, m, lang, today) {
  const exp = String(row.expiry || "").slice(0, 10);
  if (Number(row.no_plan) === 1 && Number(row.paid_ahead) !== 1 && !(exp && exp < today)) return { status: "no_plan", line, message: m.noPlan(line), renew: m.renew(line) };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(exp) || Number.isNaN(Date.parse(exp + "T12:00:00Z")))
    return { status: "unknown", line, message: m.unknown(line) };
  const days = dayDiff(exp, today);
  if (Number(row.paid_ahead) === 1)
    return { status: "active", line, message: days >= 0 ? m.ahead(line) : m.aheadLate(line), renew: null, note: null };
  const note = Number(row.exact) === 1 ? null : m.estimate;
  if (days > 0) {
    const extra = days <= 5 ? `${m.early} ${m.renew(line)}` : null;
    return { status: "active", line, expiry: exp, days_left: days, message: `${m.active(line, pretty(exp, lang))} ${m.left(days)}`, renew: extra, note };
  }
  if (days === 0) return { status: "today", line, expiry: exp, days_left: 0, message: m.today(line), renew: m.renew(line), note };
  return { status: "expired", line, expiry: exp, days_left: days, message: m.expired(line, pretty(exp, lang)), renew: m.renew(line), note };
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const LOG_TABLE = `CREATE TABLE IF NOT EXISTS website_expiry_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_hash TEXT NOT NULL,
  line_key TEXT NOT NULL,
  result TEXT NOT NULL,
  language TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`;

export async function onRequestPost({ request, env }) {
  let b;
  try {
    b = await request.json();
  } catch {
    b = {};
  }
  const lang = ["sw", "it"].includes(b.lang) ? b.lang : "en";
  const m = MSG[lang];
  const ident = airtelIdentifier(typeof b.line === "string" ? b.line.slice(0, 30) : "");
  // Honeypot: people never see this field; bots fill it in.
  if (b.website) return reply(400, { error: m.line });
  if (!ident) return reply(400, { error: m.line });
  if (!env.DB) return reply(503, { error: m.busy });

  const day = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const clientHash = await sha256Hex(`${ip}|${day}|check-expiry`);
  try {
    await env.DB.prepare(LOG_TABLE).run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_website_expiry_checks_client ON website_expiry_checks(client_hash, created_at)").run();
    const counts = await env.DB.prepare(`SELECT
        (SELECT COUNT(*) FROM website_expiry_checks WHERE client_hash = ?1 AND created_at >= datetime('now','-1 day')) AS per_client,
        (SELECT COUNT(*) FROM website_expiry_checks WHERE line_key = ?2 AND created_at >= datetime('now','-1 day')) AS per_line`)
      .bind(clientHash, ident.key).first();
    if (Number(counts?.per_client) >= MAX_PER_CLIENT_PER_DAY || Number(counts?.per_line) >= MAX_PER_LINE_PER_DAY)
      return reply(429, { error: m.many });

    const key = ident.kind === "NUMERIC" ? ident.key : ident.key.replace(/^A0*/, "");
    const row = await env.DB.prepare(lookupSql(ident.kind)).bind(key).first();
    const notFiveG = !row && !!(await env.DB.prepare(`SELECT 1 FROM ussd_phone_checks WHERE account_key = ?1 AND state = 'NOT_5G'
      AND received_at >= datetime('now','-60 days') LIMIT 1`).bind(ident.key).first().catch(() => null));
    const out = answer(row, ident, lang, nairobiToday(), notFiveG);
    // Already gave us a number for this line: do not ask again.
    if (out.ask && await env.DB.prepare(`SELECT 1 FROM website_client_updates WHERE line_key = ?1 AND status = 'PENDING' LIMIT 1`)
      .bind(ident.key).first().catch(() => null)) delete out.ask;
    await env.DB.prepare("INSERT INTO website_expiry_checks (client_hash, line_key, result, language) VALUES (?1, ?2, ?3, ?4)")
      .bind(clientHash, ident.key, out.status, lang).run();
    return reply(200, { ok: true, ...out });
  } catch (e) {
    console.error("check-expiry failed", String(e));
    return reply(500, { error: m.fail });
  }
}
