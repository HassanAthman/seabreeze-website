// node --test tests/chat.test.mjs   (made-up numbers)
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { detect, language, answerFor, customAnswer, officeHours, whenWeAnswer, lineIn, INTENTS } from "../functions/lib/chat-answers.js";
import { onRequestPost, kenyanPhone, hideNumbers } from "../functions/api/chat.js";

const ASKED = {
  RENEW: ["How do I pay?", "what is your paybill number", "nalipa aje", "nawezaje kulipia", "Can I renew before my plan expires?", "how can i pay for my 5g", "*400# is not showing", "come posso rinnovare", "account number gani"],
  PRICE: ["how much is 40mbps", "bei ya 5g ni ngapi", "what packages do you have", "Hi, how much per month?", "any christmas offer?", "quanto costa", "can i upgrade to 40 mbps", "ofa ya 99"],
  NEW: ["I want to get airtel 5g", "nataka internet nyumbani", "how much is installation", "how much is the router", "new connection", "is the router free router", "can you install in my house", "vorrei internet a casa", "bei ya kuunganishwa mpya"],
  EXPIRY: ["when does my plan expire", "when does 0101234567 end", "inaisha lini", "quando scade", "status", "what day is my internet due"],
  NO_INTERNET: ["no internet", "my wifi is not working", "hakuna mtandao", "internet is down", "my router isn't working", "non funziona internet", "router has a red light"],
  PAID: ["I paid but no internet", "nimelipa lakini hakuna internet", "did you get my payment", "ho pagato ma niente internet"],
  SLOW: ["my internet is very slow", "it keeps dropping", "inakatika sana", "internet lento"],
  WIFI: ["how do i change my wifi password", "nimesahau password", "badilisha jina la wifi"],
  MDOGO: ["can i pay in small amounts", "lipa mdogo mdogo", "do you accept installments"],
  BOOSTER: ["is it unlimited?", "do you have a booster"],
  COVERAGE: ["is it available in Kilifi", "do you cover Watamu", "inapatikana Lamu"],
  MOVE: ["can i travel with the router", "can i use it on my phone", "I am moving house"],
  OFFICE: ["where is your office", "mko wapi", "are you open on sunday", "dove siete"],
  RECEIPT: ["i need a receipt with KRA pin", "naomba risiti"],
  TV: ["do you have dstv channels", "iptv"],
  AGENT_JOB: ["i want to become an agent", "natafuta kazi", "are you hiring"],
  SMS_STOP: ["stop sending me sms"],
  PIN: ["someone asked for my pin", "are you legit"],
  TEAM: ["i want a refund", "I paid to the wrong account", "the installer has not come", "talk to a human", "my OTP expired", "nipigie simu"],
  HELLO: ["hi", "habari", "buongiorno"], THANKS: ["thank you", "asante sana"],
  UNKNOWN: ["do you sell laptops", "blah blah"]
};
test("questions reach the right answer", () => {
  const wrong = [];
  for (const [want, list] of Object.entries(ASKED)) for (const q of list) { const got = detect(q); if (got !== want) wrong.push(`${q}: ${got}, not ${want}`); }
  assert.deepEqual(wrong, []);
});
test("language follows the visitor", () => {
  assert.equal(language("bei ya 5g ni ngapi", "en"), "sw"); assert.equal(language("how much is it", "sw"), "en");
  assert.equal(language("quanto costa", "en"), "it"); assert.equal(language("5g", "it"), "it");
});
test("every answer exists in three languages and keeps the rules", () => {
  for (const i of INTENTS) for (const l of ["en", "sw", "it"]) {
    const a = answerFor(i, l, Date.parse("2027-01-05T09:00:00Z"));
    assert.ok(a.reply.length > 5, i + l);
    assert.ok(!/undefined|—/.test(a.reply + JSON.stringify(a.links)), i + l);
    assert.ok(!/KES 99/.test(a.reply), "the offer is over " + i);
  }
  assert.match(answerFor("PRICE", "en", Date.parse("2026-12-31T20:00:00Z")).reply, /KES 99 off/);
  assert.doesNotMatch(answerFor("PRICE", "en", Date.parse("2026-12-31T21:30:00Z")).reply, /KES 99/);   // 1 January in Kenya
  assert.doesNotMatch(answerFor("NEW", "en").reply, /1,999|2,999|3,999|4129691/);
});
test("opening hours skip Sundays and holidays", () => {
  assert.deepEqual(officeHours(Date.parse("2026-12-24T09:00:00Z")), { open: true, next: "2026-12-28" });
  assert.deepEqual(officeHours(Date.parse("2026-12-25T09:00:00Z")), { open: false, next: "2026-12-28" });
  assert.deepEqual(officeHours(Date.parse("2026-12-29T03:00:00Z")), { open: false, next: "2026-12-29" });
  assert.match(whenWeAnswer("en", Date.parse("2026-12-25T09:00:00Z")), /closed now.*Monday 28 December/);
});
test("numbers", () => {
  assert.equal(kenyanPhone("0185 123 456"), "254185123456"); assert.equal(kenyanPhone("+254 712 345 678"), "254712345678"); assert.equal(kenyanPhone("12345"), null);
  assert.equal(lineIn("when does 0101 234 567 end"), "0101 234 567"); assert.equal(lineIn("A000012345 please"), "A000012345");
  assert.equal(hideNumbers("call 0712 345 678 or A000012345"), "call [number] or [number]");
});
test("approved answers from the desk: whole words, longest keyword", () => {
  const rules = [{ id: 1, keywords: "laptop, laptops" }, { id: 2, keywords: "used laptops" }];
  assert.equal(customAnswer(rules, "Do you sell used laptops?").id, 2); assert.equal(customAnswer(rules, "laptopsy"), null);
});

function setup() {
  const raw = new DatabaseSync(":memory:");
  raw.exec(`CREATE TABLE customers (id INTEGER PRIMARY KEY, customer_status TEXT, primary_phone TEXT, airtel_msisdn TEXT, airtel_account TEXT);
    CREATE TABLE customer_contacts (customer_id INT, phone TEXT);
    CREATE TABLE support_tickets (id INTEGER PRIMARY KEY, customer_id INT, contact_name TEXT, contact_phone TEXT, category TEXT, priority TEXT, channel TEXT, subject TEXT, detail TEXT, status TEXT);
    CREATE TABLE support_ticket_events (id INTEGER PRIMARY KEY, ticket_id INT, new_status TEXT, note TEXT);
    CREATE TABLE auto_reply_custom (id INTEGER PRIMARY KEY, keywords TEXT, answer_en TEXT, answer_sw TEXT, status TEXT);
    INSERT INTO auto_reply_custom VALUES (1, 'laptops', 'No laptops, sorry.', NULL, 'APPROVED'), (2, 'printers', 'Draft', NULL, 'PENDING');
    INSERT INTO customers VALUES (5, 'ACTIVE', '254712000111', '0101234567', NULL);`);
  const DB = { prepare: (sql) => { let a = []; const st = { bind: (...x) => { a = x; return st; }, first: async () => raw.prepare(sql).get(...a) ?? null, all: async () => ({ results: raw.prepare(sql).all(...a) }),
    run: async () => ({ meta: { last_row_id: Number(raw.prepare(sql).run(...a).lastInsertRowid) } }) }; return st; } };
  const call = async (body, env = { DB }) => { const r = await onRequestPost({ env, request: new Request("https://x/api/chat", { method: "POST", body: JSON.stringify(body) }) }); return { status: r.status, ...(await r.json()) }; };
  return { raw, call };
}
test("a question is answered, and only unanswered words are kept, without numbers", async () => {
  const { raw, call } = setup();
  assert.equal((await call({ text: "how much" })).intent, "PRICE");
  assert.equal((await call({ text: "do you sell laptops" })).reply, "No laptops, sorry.");
  assert.equal((await call({ text: "do you sell printers 0712000111" })).ask, "message");
  assert.equal((await call({ text: "when does 0101234567 end" })).line, "0101234567");
  assert.equal((await call({ text: "0101234567" })).line, "0101234567");
  assert.deepEqual(raw.prepare("SELECT question q FROM website_chat WHERE question IS NOT NULL").all().map((x) => x.q), ["do you sell printers [number]"]);
  assert.equal((await call({ text: "how much" }, {})).intent, "PRICE");   // even without the database
});
test("a message becomes one ticket, three a day, for the right client", async () => {
  const { raw, call } = setup();
  assert.equal((await call({ message: "Help me", phone: "123" })).field, "phone");
  const r = await call({ message: "It is off since morning", phone: "0712 000 111", name: "Amina", intent: "NO_INTERNET" });
  assert.equal(r.status, 201); assert.match(r.reply, /T00001/);
  await call({ message: "Hello", phone: "0722000222", line: "0101234567" });
  const t = raw.prepare("SELECT customer_id c, contact_phone p, category k, priority pr, subject s FROM support_tickets").all().map((x) => ({ ...x }));
  assert.deepEqual(t, [{ c: 5, p: "254712000111", k: "NO_INTERNET", pr: "HIGH", s: "Website question" }, { c: 5, p: "254722000222", k: "OTHER", pr: "NORMAL", s: "Website, 5G 0101234567" }]);
  assert.equal((await call({ message: "Three", phone: "0722000222" })).status, 201);
  assert.equal((await call({ message: "Four", phone: "0722000222" })).status, 429);
  assert.equal((await call({ message: "Bot", phone: "0722000222", website: "x" })).status, 400);
});
test("help on the site is automatic: numbers to call or WhatsApp are not the way in", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const root = new URL("../public/", import.meta.url), bad = [], unknown = new Set();
  for (const f of readdirSync(root, { recursive: true }).map(String).filter((x) => x.endsWith(".html"))) {
    const html = readFileSync(new URL(f, root), "utf8");
    for (const m of html.matchAll(/#ask=([A-Z_]+)/g)) if (!INTENTS.includes(m[1])) unknown.add(m[1]);
    if (/(^|\/)contact\//.test(f)) continue;
    if (/wa\.me|href="tel:/.test(html)) bad.push(f);
  }
  assert.deepEqual(bad, []); assert.deepEqual([...unknown], []);
  const { onRequest } = await import("../functions/_middleware.js");
  for (const [from, to] of [["/help", "/support/#ask"], ["/sw/help", "/sw/support/#ask"]]) {
    const r = await onRequest({ request: new Request("https://seabreezedata.co.ke" + from), next: () => new Response("") });
    assert.equal(r.headers.get("Location"), "https://seabreezedata.co.ke" + to);
  }
});
