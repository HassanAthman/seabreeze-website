// What the website chat says (Hassan 24 Dec 2026: "a bot to respond to the website queries").
// Pure: text in, answer out. No AI service, so nothing to pay per question. The facts are the ones
// already on the site and in the SMS bot (cbriz-dashboard workers/cbriz-sms-sender/auto-reply.js);
// when a price, offer or rule changes, change it here too.
//
// Rules kept here:
//   * never an amount for a NEW connection (Airtel sets it), and that payment goes to Airtel;
//   * 40 Mbps is a limited gift from Airtel, never promised to stay;
//   * the KES 99 offer goes by itself after 31 December 2026;
//   * nothing about a client's account, except the end date from /api/check-expiry;
//   * no call or reply promised for a time we are closed (officeHours).

export const OFFER_END = "2026-12-31";
const PAYBILL = "4129691", WA = "0734 782 203";

// ---- which question is it? First match wins, so the narrow ones come first. ----
const RULES = [
  // Something went wrong with a person, a refund or an installer: always for our team.
  ["TEAM", /\b(refund\w*|reversal|reverse|rimborso|rudish\w*|complain\w*|malalamiko|reclamo|scam\w*|fraud|(wrong|incorrect)\s*(account|acc|number|paybill|line)|akaunti\s*(isiyo|mbaya|si\s*sahihi)|namba\s*(isiyo|mbaya|si\s*sahihi)|nimekosea|conto\s*sbagliato|numero\s*sbagliato)\b/i],
  ["TEAM", /(?=.*\b(installer|fundi|technician|tecnico|installatore|otp|lead\s*number|payment\s*link|happy\s*code)\b)(?=.*\b(not|never|no|late|delay\w*|waiting|wait|yet|fail\w*|expired|since|haja\w*|hajafika|bado|nasubiri|non|ancora|aspett\w*)\b|.*n['’]t\b)/i],
  ["TEAM", /\b(talk|speak|chat)\s*(to|with)\s*(a\s*|an\s*|your\s*)?(human|person|someone|agent|staff|team)\b|\b(human|real\s*person|customer\s*care|call\s*me|nipigie|nipigiwe|mhudumu|binadamu|ongea\s*na|parlare\s*con|richiamatemi|operatore)\b/i],
  ["PIN", /\b(m-?pesa\s*pin|pin\s*(number|code)|asked?\s*(me\s*)?for\s*(my\s*)?pin|is\s*(this|it)\s*(real|genuine|legit)|legit|genuine|trust|conmen)\b/i],
  ["AGENT_JOB", /\b(job|jobs|vacanc\w*|career\w*|hiring|recruit\w*|kazi|wakala|ajenti|lavoro|commission|(become|be)\s*(an?\s*)?(sales\s*)?agent|sales\s*agent|agente)\b/i],
  ["TV", /\b(iptv|internet\s*tv|tv\s*channels?|channels?|dstv|gotv|netflix|showmax|decoder|canali|vituo)\b/i],
  ["SMS_STOP", /\b(stop|unsubscribe|opt\s*out|acha|ondoa|disattiva\w*)\b.*\b(sms|message\w*|text\w*|reminder\w*|offer\w*|ujumbe|messaggi)\b|^\s*(stop|acha)\s*$/i],
  ["RECEIPT", /\b(receipts?|risiti|ricevut\w*|invoice|etr|fattura|kra)\b/i],
  ["PAID", /\b(paid|nimelipa|nimelipia|tumelipa|nililipa|pagato|nimetuma|already\s*pay\w*|payment\s*(not|did|has|is|was)\b.*|did\s*you\s*(get|receive)|mmepokea|mlipokea|haijafika)\b/i],
  ["SLOW", /\b(slow\w*|lag\w*|buffer\w*|polepole|pole\s*pole|inakatika\w*|katikati|lent[oa]|drops?|dropping|disconnect\w*|unstable|weak|cade|debole)\b(?!.*\b(lipa|pay)\b)/i],
  ["NO_INTERNET", /\b(no\s*(internet|network|connection|signal)|not\s*(working|connect\w*|browsing)|(isn|doesn|won)['’]?t\s*(work\w*|connect\w*)|hakuna\s*(internet|intaneti|mtandao|network)|haifanyi|haiwaki|haina\s*(internet|mtandao)|non\s*funziona|niente\s*internet|senza\s*internet|offline|red\s*light|is\s*down|went\s*off|internet\s*(is\s*)?(off|down))\b/i],
  ["WIFI", /\b(password|pasiwedi|paswad|passcode|nenosiri|neno\s*(la\s*)?siri|ssid|wi-?fi\s*name|jina\s*la\s*wi-?fi|(change|badilisha|cambia\w*)\b.*\b(wi-?fi|pass\w*))\b/i],
  ["MDOGO", /\b(mdogo|kidogo\s*kidogo|small\s*(amounts?|parts|bits)|instal?lments?|part\s*pay\w*|pay\s*in\s*parts|partial|a\s*rate|poco\s*alla\s*volta)\b/i],
  ["RENEW", /\b(renew\w*|pay|kulipa|kulipia|lipia|nilipe|rinnov\w*|pagare)\b.*\b(before|early|in\s*advance|kabla|mapema|prima|in\s*anticipo)\b/i],
  ["EXPIRY", /\b(expir\w*|scad\w*|inaisha|itaisha|imeisha|kuisha|mwisho|days?\s*(left|remaining)|siku\s*ngapi|due\s*date|end\s*date|my\s*(status|balance)|status|(when|what\s*day)\b.*\b(end|ends|finish\w*|run\s*out|due))\b/i],
  ["BOOSTER", /\b(booster|unlimited|fair\s*use|fup|data\s*(limit|cap)|1,?000\s*gb|1\s*tb|illimitat\w*|bila\s*kikomo)\b/i],
  ["MOVE", /\b(mov(e|ed|ing)\s*(house|home|the\s*router|to|with)|relocat\w*|travel\w*|carry|portable|power\s*bank|powerbank|nahama|kuhama|safiri|kusafiri|traslo\w*|portatile|on\s*my\s*phone|in\s*my\s*phone)\b/i],
  ["COVERAGE", /\b(coverage|my\s*area|available|do\s*you\s*(cover|reach|serve)|inapatikana|inafika|mnafika|copertura|disponibile|signal\s*(in|at)|eneo)\b/i],
  ["NEW", /\b(new\s*(connection|router|line|client|customer|installation)|install\w*|(get|buy|want|need|apply|order|join)\s*(for\s*)?(an?\s*|the\s*|your\s*)?((new|airtel|home)\s*)*(5g|internet|router|wi-?fi|connection)|connect\s*me|apply|sign\s*up|register|kujiunga|kuunganishwa|niunganish\w*|nataka\s*(5g|internet|intaneti|router|wi-?fi)|free\s*router|router\s*free|router\s*ya\s*bure|nuova\s*(connessione|linea)|attivare|vorrei\s*(il\s*|internet|5g))\b|^\s*(new|mpya|nuovo)\s*[.!?]*\s*$/i],
  ["OFFICE", /\b(office|ofisi|ufficio|shop|duka|located|location|address|mko\s*wapi|uko\s*wapi|mnapatikana|indirizzo|dove\s*siete|opening|open|hours|mnafungua|mnafunga|orari\w*|phone\s*number|contacts?|your\s*number|email|whatsapp)\b/i],
  ["RENEW", /\b(renew\w*|rinnov\w*|paybill|pay\s*bill|till|m-?pesa|(how|where)\b.*\bpay|to\s*pay|pay\s*for|kulipa|kulipia|lipia|lipa|nalipa\w*|nilipe|pagare|account\s*(number|no)|\*?400#?|\*?201#?|myairtel|early|mapema)\b/i],
  ["PRICE", /\b(prices?|cost\w*|how\s*much|charges?|bei|pesa\s*ngapi|ngapi|gharama|packages?|plans?|kifurushi|vifurushi|mbps|speeds?|offers?|discount|ofa|punguzo|prezz\w*|quanto|offert\w*|upgrade|downgrade|99|christmas|30\s*days|90\s*days|180\s*days)\b/i],
  ["THANKS", /^\s*(ok(ay)?|sawa|thanks?(\s*you)?|thank\s*you.{0,20}|asante(\s*sana)?|grazie(\s*mille)?|great|perfect|poa)\s*[.!]*\s*$/i],
  ["HELLO", /^\s*(hi+|hello|hey|help|habari|hujambo|jambo|mambo|niaje|sasa|salaa?m|ciao|buongiorno|buonasera|salve|aiuto|good\s*(morning|afternoon|evening))\b.{0,25}$/i]
];

// "How much is a new connection?" is about the new connection, not the renewal prices.
const NEW_PRICE = /(?=.*\b(new|mpya|install\w*|connection|kuunganishwa|connect|nuov\w*|router)\b)(?=.*\b(price|cost\w*|how\s*much|bei|ngapi|gharama|charges?|fee|quanto|prezzo)\b)/i;

export function detect(text) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!t) return "HELLO";
  for (const [intent, re] of RULES) {
    if ((intent === "OFFICE" || intent === "RENEW" || intent === "MOVE") && NEW_PRICE.test(t)) return "NEW";
    if (re.test(t)) return intent;
  }
  return NEW_PRICE.test(t) ? "NEW" : "UNKNOWN";
}

// A 5G line or account typed in the message, for "when does 0101234567 end?".
export function lineIn(text) {
  const m = /\b[Aa]\s?\d{6,10}\b|\+?\b\d[\d\s-]{7,14}\d\b/.exec(String(text ?? ""));
  return m ? m[0].trim() : null;
}

// The language typed, when it is clearly not the language of the page.
const SW = /\b(nini|lini|mpya|yangu|wangu|nime\w+|habari|bei|ngapi|inaisha|imeisha|tafadhali|nataka|haifanyi|hakuna|naomba|kwa|ya|sasa|mambo|jambo|asante|mtandao|malipo|kulipia|kulipa|lipia|wapi|gani|vipi|je|mimi|yenu|mnapatikana|nawezaje|naweza)\b/gi;
const IT = /\b(ciao|buongiorno|buonasera|grazie|salve|quanto|costa|prezzi?|rinnov\w+|scade|scadenza|pagare|pagato|aiuto|vorrei|non|funziona|sono|della|il|mio|mia|come|dove|quando|posso|che)\b/gi;
const EN = /\b(what|when|where|how|why|my|is|are|the|please|thanks|you|your|i|me|not|working|paid|want|need|can|do|does|it|to|for|and)\b/gi;
export function language(text, page = "en") {
  const n = (re) => (String(text ?? "").match(re) || []).length;
  const score = { sw: n(SW), it: n(IT), en: n(EN) };
  const best = Object.keys(score).sort((a, b) => score[b] - score[a])[0];
  return score[best] > (score[page] ?? 0) ? best : page;
}

// ---- our hours: Mon-Sat 8 AM to 5 PM, closed on Sundays and Kenya's public holidays ----
// Same rule as officeHours() in cbriz-dashboard agent/index.html. Idd is not here: it is announced late.
const HOLIDAYS = new Set(["01-01", "05-01", "06-01", "10-10", "10-20", "12-12", "12-25", "12-26"]);
function holiday(d) {
  const y = d.getUTCFullYear(), a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  const off = Math.round((Date.UTC(y, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1)) / 864e5);
  const key = (x) => x.toISOString().slice(5, 10);
  return off === -2 || off === 1 || HOLIDAYS.has(key(d)) || (d.getUTCDay() === 1 && HOLIDAYS.has(key(new Date(+d - 864e5))));
}
export function officeHours(now = Date.now()) {
  const d = new Date(now + 3 * 3600e3), h = d.getUTCHours(), shut = (x) => x.getUTCDay() === 0 || holiday(x);
  const open = !shut(d) && h >= 8 && h < 17;
  let n = d;
  if (shut(d) || h >= 8) do n = new Date(+n + 864e5); while (shut(n));
  return { open, next: n.toISOString().slice(0, 10) };
}
const LOCALE = { en: "en-GB", sw: "sw-KE", it: "it-IT" };
const day = (iso, lang) => new Date(iso + "T12:00:00Z").toLocaleDateString(LOCALE[lang], { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export function whenWeAnswer(lang, now) {
  const o = officeHours(now), d = day(o.next, lang);
  if (o.open) return { en: "Our team is in the office now and will get back to you.", sw: "Timu yetu iko ofisini sasa na itakujibu.", it: "Il nostro team è in ufficio ora e ti risponderà." }[lang];
  return { en: `Our office is closed now. We open on ${d} at 8 AM and will answer you then.`, sw: `Ofisi yetu imefungwa sasa. Tunafungua ${d} saa 2 asubuhi, na tutakujibu.`, it: `Il nostro ufficio è chiuso ora. Apriamo ${d} alle 8 e ti risponderemo.` }[lang];
}

// ---- the answers ----
// links: [label key, page]. ask "line": the chat then asks for the 5G number and checks the end
// date. ask "message": the chat opens the message form. category: what the ticket is filed under.
const TC = { en: "Airtel T&Cs apply.", sw: "Vigezo na masharti ya Airtel vinatumika.", it: "Si applicano i termini e condizioni di Airtel." };
const LINK = {
  renew: ["/renew-airtel-5g/", { en: "How to pay", sw: "Jinsi ya kulipa", it: "Come pagare" }],
  get5g: ["/get-airtel-5g/", { en: "Apply for Airtel 5G", sw: "Omba Airtel 5G", it: "Richiedi Airtel 5G" }],
  mdogo: ["/lipa-mdogo-mdogo/", { en: "Lipa Mdogo Mdogo", sw: "Lipa Mdogo Mdogo", it: "Lipa Mdogo Mdogo" }],
  coverage: ["/coverage/", { en: "Check your area", sw: "Angalia eneo lako", it: "Controlla la tua zona" }],
  wifi: ["/support/change-wifi-password/", { en: "Steps with pictures", sw: "Hatua kwa picha", it: "Guida con immagini" }],
  slow: ["/support/slow-internet/", { en: "Slow internet guide", sw: "Mwongozo wa intaneti polepole", it: "Guida internet lento" }],
  noNet: ["/support/no-internet/", { en: "No internet guide", sw: "Mwongozo wa kukosa intaneti", it: "Guida senza internet" }],
  jobs: ["/we-are-hiring/", { en: "Apply as an agent", sw: "Omba kuwa wakala", it: "Candidati come agente" }],
  tv: ["/internet-tv/", { en: "Internet TV", sw: "Internet TV", it: "Internet TV" }],
  sms: ["/sms/", { en: "SMS preferences", sw: "Mipangilio ya SMS", it: "Preferenze SMS" }],
  contact: ["/contact/", { en: "Contact page", sw: "Mawasiliano", it: "Contatti" }],
  safe: ["/support/stay-safe/", { en: "Stay safe", sw: "Kaa salama", it: "Sicurezza" }]
};
const ANSWERS = {
  HELLO: { en: "Hello! How can we help you today?", sw: "Habari! Tukusaidie na nini leo?", it: "Ciao! Come possiamo aiutarti oggi?", menu: true },
  THANKS: { en: "You are welcome! Is there anything else?", sw: "Karibu sana! Kuna jambo lingine?", it: "Prego! C'è altro?", menu: true },
  RENEW: { links: ["renew", "mdogo"],
    en: `Pay with M-Pesa on any phone, no internet needed:\n1. Lipa na M-Pesa, then Pay Bill\n2. Business number: ${PAYBILL}\n3. Account: your Airtel 5G number\n4. Enter the amount and your PIN\nPaying early is fine: your new plan starts when the current one ends, so you lose no days.`,
    sw: `Lipa kwa M-Pesa kwenye simu yoyote, bila intaneti:\n1. Lipa na M-Pesa, kisha Pay Bill\n2. Namba ya biashara: ${PAYBILL}\n3. Akaunti: namba yako ya Airtel 5G\n4. Weka kiasi na PIN yako\nUnaweza kulipa mapema: kifurushi kipya kinaanza cha sasa kikiisha, kwa hivyo hupotezi siku.`,
    it: `Paga con M-Pesa da qualsiasi telefono, senza internet:\n1. Lipa na M-Pesa, poi Pay Bill\n2. Numero aziendale: ${PAYBILL}\n3. Conto: il tuo numero Airtel 5G\n4. Inserisci l'importo e il PIN\nPuoi pagare in anticipo: il nuovo piano inizia quando finisce quello attuale, senza perdere giorni.` },
  PRICE: { links: ["renew"], offer: true, tc: true,
    en: "To renew Airtel 5G (KES):\n15 Mbps: 30 days 1,999, 90 days 5,399, 180 days 9,999\n40 Mbps: 30 days 2,999, 90 days 8,099, 180 days 14,999\nThe 40 Mbps speed is a limited-time gift from Airtel on its 30 Mbps plan and may end.\nFor a new connection, Airtel shows you the amount when you apply.",
    sw: "Kulipia Airtel 5G (KES):\n15 Mbps: siku 30 1,999, siku 90 5,399, siku 180 9,999\n40 Mbps: siku 30 2,999, siku 90 8,099, siku 180 14,999\nKasi ya 40 Mbps ni zawadi ya muda kutoka Airtel kwenye kifurushi cha 30 Mbps, na inaweza kuisha.\nKwa kuunganishwa mara ya kwanza, Airtel inakuonyesha kiasi ukiomba.",
    it: "Per rinnovare Airtel 5G (KES):\n15 Mbps: 30 giorni 1.999, 90 giorni 5.399, 180 giorni 9.999\n40 Mbps: 30 giorni 2.999, 90 giorni 8.099, 180 giorni 14.999\nLa velocità di 40 Mbps è un regalo temporaneo di Airtel sul piano da 30 Mbps e può finire.\nPer una nuova connessione, Airtel mostra l'importo al momento della richiesta." },
  NEW: { links: ["get5g", "coverage"], tc: true, category: "INSTALLATION",
    en: "To get Airtel 5G at home, apply on our website. We start your request with Airtel, Airtel sends you a payment link with the amount, and you pay Airtel directly. Airtel's installer then checks the signal at your place before connecting you. Airtel gives the 5G router free, as long as you renew every month for the next 12 months.",
    sw: "Kupata Airtel 5G nyumbani, omba kwenye tovuti yetu. Tunaanzisha ombi lako kwa Airtel, Airtel inakutumia link ya malipo yenye kiasi, na unalipa Airtel moja kwa moja. Kisha fundi wa Airtel anaangalia mtandao kwako kabla ya kukuunganisha. Airtel inatoa router ya 5G bure, mradi ulipie kila mwezi kwa miezi 12 ijayo.",
    it: "Per avere Airtel 5G a casa, fai richiesta sul nostro sito. Noi avviamo la pratica con Airtel, Airtel ti invia un link di pagamento con l'importo e tu paghi direttamente Airtel. Poi l'installatore di Airtel controlla il segnale da te prima di collegarti. Airtel dà il router 5G gratis, a patto di rinnovare ogni mese per i prossimi 12 mesi." },
  EXPIRY: { ask: "line",
    en: "I can check that now. What is your Airtel 5G number? It is the number of the SIM in your router.",
    sw: "Naweza kuangalia sasa. Namba yako ya Airtel 5G ni ipi? Ni namba ya laini iliyo ndani ya router yako.",
    it: "Posso controllare subito. Qual è il tuo numero Airtel 5G? È il numero della SIM nel router." },
  NO_INTERNET: { ask: "line", fix: true, links: ["noNet"], category: "NO_INTERNET",
    en: "Sorry about that. Please switch the router off for 30 seconds, then on, and wait 2 minutes. If you have a unit outside, check that its cable is pushed firmly into port 1, marked WAN, at the back of the router. While it starts, let me check if your plan is still running. What is your Airtel 5G number?",
    sw: "Pole sana. Tafadhali zima router kwa sekunde 30, kisha iwashe na usubiri dakika 2. Kama una kifaa cha nje, hakikisha waya wake umeingia vizuri kwenye tundu namba 1, lenye alama ya WAN, nyuma ya router. Wakati inawaka, niangalie kama kifurushi chako bado kinaendelea. Namba yako ya Airtel 5G ni ipi?",
    it: "Ci dispiace. Spegni il router per 30 secondi, riaccendilo e aspetta 2 minuti. Se hai un'unità esterna, controlla che il suo cavo sia ben inserito nella porta 1, con la scritta WAN, sul retro del router. Intanto controllo se il tuo piano è ancora attivo. Qual è il tuo numero Airtel 5G?" },
  PAID: { ask: "line", fix: true, category: "RENEWAL_NOT_LOADED",
    en: `Thank you for paying. Please check that your M-Pesa message shows Paybill ${PAYBILL} and your correct Airtel 5G number. Most lines are renewed within minutes. What is your Airtel 5G number? I will check your end date.`,
    sw: `Asante kwa kulipa. Tafadhali hakikisha ujumbe wa M-Pesa unaonyesha Paybill ${PAYBILL} na namba yako sahihi ya Airtel 5G. Laini nyingi huwekwa ndani ya dakika chache. Namba yako ya Airtel 5G ni ipi? Nitaangalia tarehe ya mwisho.`,
    it: `Grazie per il pagamento. Controlla che il messaggio M-Pesa mostri il Paybill ${PAYBILL} e il tuo numero Airtel 5G corretto. Quasi tutte le linee vengono rinnovate in pochi minuti. Qual è il tuo numero Airtel 5G? Controllo la data di scadenza.` },
  SLOW: { links: ["slow"], fix: true, category: "SLOW",
    en: "Sorry about that. Please try these first:\n1. Switch the router off for 30 seconds, then on\n2. Put it near a window, high up, away from metal and thick walls\n3. Check if many phones or TVs are streaming at once\n4. After 1,000 GB in one plan, the speed drops to 2 Mbps until you renew",
    sw: "Pole sana. Tafadhali jaribu haya kwanza:\n1. Zima router kwa sekunde 30, kisha iwashe\n2. Iweke karibu na dirisha, juu, mbali na chuma na kuta nene\n3. Angalia kama simu au TV nyingi zinatumia intaneti kwa pamoja\n4. Baada ya GB 1,000 kwenye kifurushi kimoja, kasi inashuka hadi 2 Mbps hadi ulipie tena",
    it: "Ci dispiace. Prova prima così:\n1. Spegni il router per 30 secondi, poi riaccendilo\n2. Mettilo vicino a una finestra, in alto, lontano da metallo e muri spessi\n3. Controlla se molti telefoni o TV sono in streaming insieme\n4. Dopo 1.000 GB in un piano, la velocità scende a 2 Mbps fino al rinnovo" },
  WIFI: { links: ["wifi"], fix: true, category: "WIFI_SETTINGS",
    en: "On a phone connected to your router's WiFi:\n1. Open Chrome and type 192.168.1.1\n2. Tap Login and sign in (username and password are usually admin)\n3. Open the WiFi settings, change the name or password, then tap Save\nYour phones and TVs will then need the new password.",
    sw: "Kwenye simu iliyounganishwa na WiFi ya router yako:\n1. Fungua Chrome na uandike 192.168.1.1\n2. Bonyeza Login uingie (username na password kwa kawaida ni admin)\n3. Fungua mipangilio ya WiFi, badilisha jina au password, kisha bonyeza Save\nSimu na TV zako zitahitaji password mpya.",
    it: "Su un telefono collegato al WiFi del router:\n1. Apri Chrome e scrivi 192.168.1.1\n2. Tocca Login ed entra (nome utente e password di solito sono admin)\n3. Apri le impostazioni WiFi, cambia nome o password, poi tocca Save\nTelefoni e TV avranno poi bisogno della nuova password." },
  MDOGO: { links: ["mdogo"],
    en: `Yes, with Lipa Mdogo Mdogo. It is for 15 Mbps renewals:\n1. Pay from KES 500 through Paybill ${PAYBILL}, Account = your 5G number\n2. Pay again whenever you can, and we add it up\n3. We renew your line when the total reaches the full 1,999\n4. Finish within 30 days of your first payment. After that, your money is safe but you pay the remaining amount in one payment\nThere is no extra charge. Part payments give no internet until the total is complete.`,
    sw: `Ndiyo, kwa Lipa Mdogo Mdogo. Ni ya kulipia 15 Mbps:\n1. Lipa kuanzia KES 500 kupitia Paybill ${PAYBILL}, Akaunti = namba yako ya 5G\n2. Lipa tena ukiweza, nasi tunajumlisha\n3. Tunaweka laini yako jumla ikifika 1,999 kamili\n4. Maliza ndani ya siku 30 tangu malipo ya kwanza. Baada ya hapo, pesa zako ziko salama lakini unalipa yote yaliyobaki kwa mara moja\nHakuna gharama ya ziada. Malipo ya sehemu hayakupi intaneti hadi jumla ikamilike.`,
    it: `Sì, con Lipa Mdogo Mdogo. Vale per i rinnovi da 15 Mbps:\n1. Paga da KES 500 con il Paybill ${PAYBILL}, Conto = il tuo numero 5G\n2. Paga ancora quando puoi, noi sommiamo\n3. Rinnoviamo la linea quando il totale arriva a 1.999\n4. Finisci entro 30 giorni dal primo pagamento. Dopo, i tuoi soldi restano al sicuro ma paghi tutto il resto in una volta\nNessun costo extra. I pagamenti parziali non danno internet finché il totale non è completo.` },
  BOOSTER: { tc: true,
    en: "The plans are unlimited, with a fair use limit of 1,000 GB. After that you keep browsing at 2 Mbps until you renew, or you can buy a 300 GB booster for KES 1,000 in the MyAirtel app.",
    sw: "Vifurushi havina kikomo, kwa matumizi ya haki ya GB 1,000. Baada ya hapo unaendelea kwa 2 Mbps hadi ulipie tena, au unaweza kununua booster ya GB 300 kwa KES 1,000 kwenye app ya MyAirtel.",
    it: "I piani sono illimitati, con un limite di uso corretto di 1.000 GB. Poi continui a navigare a 2 Mbps fino al rinnovo, oppure puoi acquistare un booster da 300 GB a KES 1.000 nell'app MyAirtel." },
  MOVE: { links: ["coverage"], tc: true, category: "RELOCATION",
    en: "The plan works only in the Airtel 5G router, not in a phone. The router uses a SIM card, so you can take it with you where there is Airtel network coverage. The speed depends on the signal there.",
    sw: "Kifurushi kinafanya kazi kwenye router ya Airtel 5G tu, si kwenye simu. Router inatumia laini ya SIM, kwa hivyo unaweza kwenda nayo mahali penye mtandao wa Airtel. Kasi inategemea mtandao wa hapo.",
    it: "Il piano funziona solo nel router Airtel 5G, non nel telefono. Il router usa una SIM, quindi puoi portarlo con te dove c'è copertura di rete Airtel. La velocità dipende dal segnale sul posto." },
  COVERAGE: { links: ["coverage", "get5g"], tc: true, category: "INSTALLATION",
    en: "The service runs on the Airtel network, 5G or 4G, in many towns across Kenya. You can look up your area here. Airtel's installer always checks the signal at your place before connecting you.",
    sw: "Huduma inatumia mtandao wa Airtel, 5G au 4G, katika miji mingi ya Kenya. Unaweza kuangalia eneo lako hapa. Fundi wa Airtel huangalia mtandao kwako kabla ya kukuunganisha.",
    it: "Il servizio usa la rete Airtel, 5G o 4G, in molte città del Kenya. Qui puoi cercare la tua zona. L'installatore di Airtel controlla sempre il segnale da te prima di collegarti." },
  // Opened by a button on a page (public/chat.js): no words lead here.
  CHECK_AREA: { ask: "message", category: "INSTALLATION",
    en: "Which area? Tell us your town or estate and the nearest landmark, and leave your number. We check the Airtel signal there and get back to you.",
    sw: "Ni eneo gani? Tuambie mji au mtaa wako na alama iliyo karibu, na uache namba yako. Tunaangalia mtandao wa Airtel hapo na kukujibu.",
    it: "Quale zona? Scrivi la tua città o zona e un punto di riferimento vicino, e lascia il tuo numero. Controlliamo il segnale Airtel e ti rispondiamo." },
  BALANCE: { links: ["mdogo"], leave: true, category: "BILLING",
    en: `We SMS you the balance after every Lipa Mdogo Mdogo payment. To see it again, SMS MDOGO to ${WA} from the phone registered on your line, and the answer comes in seconds. For your safety it is not shown here.`,
    sw: `Tunakutumia salio kwa SMS baada ya kila malipo ya Lipa Mdogo Mdogo. Kuliona tena, tuma SMS MDOGO kwa ${WA} kutoka simu iliyosajiliwa kwenye laini yako, na jibu linakuja kwa sekunde chache. Kwa usalama wako halionyeshwi hapa.`,
    it: `Dopo ogni pagamento Lipa Mdogo Mdogo ti inviamo il saldo via SMS. Per rivederlo, invia un SMS con MDOGO al ${WA} dal telefono registrato sulla tua linea: la risposta arriva in pochi secondi. Per la tua sicurezza non lo mostriamo qui.` },
  OFFICE: { links: ["contact"],
    en: `Our office is opposite Co-operative Bank, Malindi. We are open Monday to Saturday, 8 AM to 5 PM, and closed on Sundays and public holidays.\nMost things are quicker here than by phone: ask me, or leave a message for our team. The office line is on our contact page.\nYou can renew any time without coming in.`,
    sw: `Ofisi yetu iko mkabala na Co-operative Bank, Malindi. Tunafungua Jumatatu hadi Jumamosi, saa 2 asubuhi hadi saa 11 jioni, na tunafunga Jumapili na sikukuu.\nMambo mengi ni haraka zaidi hapa kuliko kwa simu: niulize, au uiachie timu yetu ujumbe. Simu ya ofisi iko kwenye ukurasa wa mawasiliano.\nUnaweza kulipia wakati wowote bila kufika ofisini.`,
    it: `Il nostro ufficio è di fronte alla Co-operative Bank, Malindi. Siamo aperti dal lunedì al sabato, dalle 8 alle 17, chiusi la domenica e nei giorni festivi.\nQui fai prima che al telefono: chiedi a me o lascia un messaggio al nostro team. Il numero dell'ufficio è nella pagina contatti.\nPuoi rinnovare quando vuoi senza venire da noi.` },
  RECEIPT: { category: "BILLING", leave: true,
    en: "Your M-Pesa message is your receipt. Need an official Seabreeze receipt, for example to claim from your employer? Leave us a message with your 5G number and the name for the receipt. It is not an ETR tax receipt.",
    sw: "Ujumbe wa M-Pesa ndio risiti yako. Unahitaji risiti rasmi ya Seabreeze, mfano kudai kazini? Tuachie ujumbe wenye namba yako ya 5G na jina la kuandika kwenye risiti. Si risiti ya kodi ya ETR.",
    it: "Il messaggio M-Pesa è la tua ricevuta. Ti serve una ricevuta ufficiale Seabreeze, per esempio per il datore di lavoro? Lasciaci un messaggio con il tuo numero 5G e il nome per la ricevuta. Non è una ricevuta fiscale ETR." },
  TV: { links: ["tv"], ask: "message",
    en: `Internet TV is a yearly plan that works on any good internet, and we set it up for you. Leave your number and tell us your TV or device, and we send you the current price and what is on offer.`,
    sw: `Internet TV ni kifurushi cha mwaka kinachofanya kazi kwenye intaneti yoyote nzuri, nasi tunakuwekea. Acha namba yako na utuambie TV au kifaa chako, nasi tutakutumia bei ya sasa na kilichopo.`,
    it: `Internet TV è un piano annuale che funziona con qualsiasi buona connessione, e lo configuriamo noi. Lascia il tuo numero e dicci quale TV o dispositivo hai: ti inviamo il prezzo attuale e l'offerta.` },
  AGENT_JOB: { links: ["jobs"],
    en: "We are looking for sales agents across Kenya. All you need is a smartphone and the drive to sell. You earn a commission for new clients and for their renewals. Apply here in one minute.",
    sw: "Tunatafuta mawakala wa mauzo kote Kenya. Unahitaji simu janja na bidii ya kuuza tu. Unapata kamisheni kwa wateja wapya na wanapolipia tena. Omba hapa kwa dakika moja.",
    it: "Cerchiamo agenti di vendita in tutto il Kenya. Bastano uno smartphone e la voglia di vendere. Guadagni una commissione sui nuovi clienti e sui loro rinnovi. Candidati qui in un minuto." },
  SMS_STOP: { links: ["sms"],
    en: `You can stop our offers, the renewal reminders or both on this page, or SMS STOP to ${WA}.`,
    sw: `Unaweza kusimamisha ofa zetu, vikumbusho vya kulipia au vyote kwenye ukurasa huu, au tuma SMS STOP kwa ${WA}.`,
    it: `Puoi fermare le nostre offerte, i promemoria di rinnovo o entrambi in questa pagina, oppure invia un SMS con STOP al ${WA}.` },
  PIN: { links: ["safe"], leave: true,
    en: `We never ask for your M-Pesa PIN, by phone, SMS or in this chat. Renewals go only through Paybill ${PAYBILL}, and M-Pesa shows SEABREEZE DATA VENTURES before your PIN: any other name, do not pay. An installer is never paid in cash. Seabreeze Data Ventures Ltd is an authorised Airtel Kenya partner. If something looks wrong, leave us a message.`,
    sw: `Hatuulizi PIN yako ya M-Pesa kamwe, kwa simu, SMS au hapa. Malipo ya kulipia tena ni kupitia Paybill ${PAYBILL} tu, na M-Pesa inaonyesha SEABREEZE DATA VENTURES kabla ya PIN: jina lingine, usilipe. Fundi halipwi pesa taslimu. Seabreeze Data Ventures Ltd ni mshirika aliyeidhinishwa wa Airtel Kenya. Ukiona jambo la kutiliwa shaka, tuachie ujumbe.`,
    it: `Non chiediamo mai il PIN M-Pesa, né per telefono, né per SMS, né in questa chat. I rinnovi passano solo dal Paybill ${PAYBILL} e M-Pesa mostra SEABREEZE DATA VENTURES prima del PIN: con un altro nome, non pagare. L'installatore non si paga mai in contanti. Seabreeze Data Ventures Ltd è un partner autorizzato di Airtel Kenya. Se qualcosa non ti convince, lasciaci un messaggio.` },
  TEAM: { ask: "message",
    en: "This one is for our team. Leave your number and tell us what happened, and we will follow it up.",
    sw: "Hili ni la timu yetu. Acha namba yako na utuambie kilichotokea, nasi tutafuatilia.",
    it: "Di questo si occupa il nostro team. Lascia il tuo numero e raccontaci cosa è successo: ce ne occupiamo noi." },
  UNKNOWN: { ask: "message",
    en: "I do not have an answer for that, but our team does. Leave your number and we will get back to you.",
    sw: "Sina jibu la hilo, lakini timu yetu inalo. Acha namba yako nasi tutakujibu.",
    it: "Non ho una risposta per questo, ma il nostro team sì. Lascia il tuo numero e ti risponderemo." }
};
const OFFER = {
  en: "Christmas offer until 31 December: KES 99 off your first renewal through our Paybill.",
  sw: "Ofa ya Krismasi hadi 31 Desemba: punguzo la KES 99 kwa malipo yako ya kwanza kupitia Paybill yetu.",
  it: "Offerta di Natale fino al 31 dicembre: KES 99 di sconto sul tuo primo rinnovo tramite il nostro Paybill."
};

export const INTENTS = Object.keys(ANSWERS);
export const categoryOf = (intent) => (Object.hasOwn(ANSWERS, intent) && ANSWERS[intent].category) || "OTHER";

export function answerFor(intent, lang = "en", now = Date.now()) {
  const a = Object.hasOwn(ANSWERS, intent) ? ANSWERS[intent] : ANSWERS.UNKNOWN;
  const today = new Date(now + 3 * 3600e3).toISOString().slice(0, 10);
  let text = a[lang] || a.en;
  if (a.offer && today <= OFFER_END) text += "\n" + OFFER[lang];
  if (a.tc) text += "\n" + TC[lang];
  return { intent, lang, reply: text, links: (a.links || []).map((k) => ({ href: (lang === "en" ? "" : "/" + lang) + LINK[k][0], label: LINK[k][1][lang] })),
    ask: a.ask || null, fix: !!a.fix, leave: !!a.leave, menu: !!a.menu };
}

// ---- answers Hassan approved on the desk (CBriz > Client Questions, table auto_reply_custom) ----
// Same match as customRuleMatch in the SMS bot: whole words, the longest keyword wins.
export function customAnswer(rules, text) {
  const norm = (s) => String(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const t = " " + norm(text) + " ";
  let pick = null, len = 0;
  for (const r of rules || [])
    for (const k of String(r.keywords ?? "").split(",").map(norm))
      if (k.length >= 2 && k.length > len && t.includes(" " + k + " ")) { pick = r; len = k.length; }
  return pick;
}
