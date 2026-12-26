// "Ask us": the chat on every page (Hassan 24 Dec 2026). Automatic answers from /api/chat, the end
// date of a 5G line from /api/check-expiry, and a message to the team for the rest (a support ticket
// in CBriz). On laptops it is a floating button; on phones the fourth item in the bottom bar.
// Since 26 Dec 2026 it stands where our WhatsApp and phone numbers were (Hassan: "offload work on me"):
// any link to #ask opens it, and #ask=PAID starts on that answer. SMS links use seabreezedata.co.ke/help.
(function () {
  var btn = document.querySelector("a.ask-btn");
  if (!btn || !window.fetch) return;
  var lang = (document.documentElement.lang || "en").slice(0, 2);
  var ALL = {
    en: { open: "Ask us", title: "Ask Seabreeze", sub: "Automatic answers day and night. Our team answers the rest.", hello: "Hello! What would you like to know? Tap one below or type your question.", close: "Close chat", ph: "Type your question", phLine: "Your Airtel 5G number", phReach: "Your phone number", send: "Send", wait: "One moment…",
      net: "No connection. Please try again, or email support@seabreezedata.co.ke.", leave: "Message our team", menu: "Other questions", works: "It works now", still: "Still not working", restart: "No internet? Switch the router off for 30 seconds, then on, and wait 2 minutes.", glad: "Glad it works! Enjoy your 5G.", noLine: "I cannot find my number",
      reach: "Which phone can we reach you on when the date is ready? The one you carry, not the router.", reachOk: "Thank you, we have your number.", fMsg: "How can we help?", fPaid: "Paste your M-Pesa message", again: "Check again", paidWait: "If you paid just now, wait 3 minutes and tap Check again. Paid longer ago? Send us the M-Pesa message and our team will fix it.", fPhone: "Your phone number", fName: "Your name (optional)", fSend: "Send to our team", bad: "Please type a full number, e.g. 0712 345 678.",
      chips: { RENEW: "How do I pay?", EXPIRY: "When does my plan end?", NO_INTERNET: "No internet", PRICE: "Prices", NEW: "Get Airtel 5G", WIFI: "Change WiFi password" } },
    sw: { open: "Uliza", title: "Uliza Seabreeze", sub: "Majibu ya papo hapo usiku na mchana. Mengine timu yetu inajibu.", hello: "Habari! Ungependa kujua nini? Bonyeza moja hapa chini au andika swali lako.", close: "Funga", ph: "Andika swali lako", phLine: "Namba yako ya Airtel 5G", phReach: "Namba yako ya simu", send: "Tuma", wait: "Subiri kidogo…",
      net: "Hakuna mtandao. Jaribu tena, au tuma email support@seabreezedata.co.ke.", leave: "Tuma ujumbe kwa timu", menu: "Maswali mengine", works: "Sasa inafanya kazi", still: "Bado haifanyi kazi", restart: "Hakuna intaneti? Zima router kwa sekunde 30, kisha iwashe na usubiri dakika 2.", glad: "Tunafurahi! Furahia 5G yako.", noLine: "Sipati namba yangu",
      reach: "Tukupate kwa simu gani tarehe ikiwa tayari? Unayotembea nayo, si ya router.", reachOk: "Asante, tumepata namba yako.", fMsg: "Tukusaidie vipi?", fPaid: "Bandika ujumbe wako wa M-Pesa", again: "Angalia tena", paidWait: "Kama umelipa sasa hivi, subiri dakika 3 kisha bonyeza Angalia tena. Ulilipa mapema zaidi? Tutumie ujumbe wa M-Pesa, na timu yetu itarekebisha.", fPhone: "Namba yako ya simu", fName: "Jina lako (si lazima)", fSend: "Tuma kwa timu yetu", bad: "Tafadhali andika namba kamili, mfano 0712 345 678.",
      chips: { RENEW: "Nalipa vipi?", EXPIRY: "Kifurushi kinaisha lini?", NO_INTERNET: "Hakuna intaneti", PRICE: "Bei", NEW: "Pata Airtel 5G", WIFI: "Badilisha password ya WiFi" } },
    it: { open: "Chiedi", title: "Chiedi a Seabreeze", sub: "Risposte automatiche giorno e notte. Al resto risponde il nostro team.", hello: "Ciao! Che cosa vuoi sapere? Tocca una voce qui sotto o scrivi la tua domanda.", close: "Chiudi", ph: "Scrivi la tua domanda", phLine: "Il tuo numero Airtel 5G", phReach: "Il tuo numero di telefono", send: "Invia", wait: "Un momento…",
      net: "Nessuna connessione. Riprova, oppure scrivi a support@seabreezedata.co.ke.", leave: "Scrivi al nostro team", menu: "Altre domande", works: "Ora funziona", still: "Ancora non funziona", restart: "Niente internet? Spegni il router per 30 secondi, riaccendilo e aspetta 2 minuti.", glad: "Che bello! Goditi il tuo 5G.", noLine: "Non trovo il mio numero",
      reach: "A quale telefono possiamo contattarti quando la data è pronta? Quello che porti con te, non il router.", reachOk: "Grazie, abbiamo il tuo numero.", fMsg: "Come possiamo aiutarti?", fPaid: "Incolla il messaggio M-Pesa", again: "Controlla di nuovo", paidWait: "Se hai pagato adesso, aspetta 3 minuti e tocca Controlla di nuovo. Hai pagato prima? Inviaci il messaggio M-Pesa e il nostro team sistemerà tutto.", fPhone: "Il tuo numero di telefono", fName: "Il tuo nome (facoltativo)", fSend: "Invia al nostro team", bad: "Scrivi un numero completo, es. 0712 345 678.",
      chips: { RENEW: "Come pago?", EXPIRY: "Quando scade il piano?", NO_INTERNET: "Niente internet", PRICE: "Prezzi", NEW: "Attiva Airtel 5G", WIFI: "Cambia password WiFi" } }
  };
  var T = ALL[lang] || ALL.en;
  var box, log, form, input, sendBtn, opener, busy = false, mode = "", fix = false;
  var last = { q: "", intent: "", line: "" };   // carried into the message to the team
  var KEY = "sbchat-" + lang, saved = [];
  try { saved = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch (e) { saved = []; }

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function bubble(m) {
    var p = el("div", "ask-b" + (m.me ? " ask-me" : ""), m.t);
    if (m.l && m.l.length) {
      var d = el("div", "ask-links");
      m.l.forEach(function (x) { var a = el("a", "", x.label); a.href = x.href; d.appendChild(a); });
      p.appendChild(d);
    }
    log.appendChild(p);
    return p;
  }
  function say(t, me, links) {
    if (!t) return;
    var m = { t: t, me: me ? 1 : 0, l: links };
    var p = bubble(m);
    saved.push(m); saved = saved.slice(-30);
    try { sessionStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* private mode */ }
    // A long answer is read from its top, not its end.
    log.scrollTop = me ? log.scrollHeight : Math.max(0, p.offsetTop - 12);
  }
  function clearChoices() { [].forEach.call(log.querySelectorAll(".ask-chips,.ask-form,.ask-wait"), function (n) { n.remove(); }); }
  function chips(list) {
    var w = el("div", "ask-chips");
    list.forEach(function (c) { var b = el("button", c[2] ? "ask-main" : "", c[0]); b.type = "button"; b.onclick = c[1]; w.appendChild(b); });
    log.appendChild(w);
    // The choices stay in view when the last answer and they fit together.
    var b = log.querySelectorAll(".ask-b"), top = b.length ? b[b.length - 1].offsetTop : 0;
    if (log.scrollHeight - top < log.clientHeight) log.scrollTop = log.scrollHeight;
  }
  function setMode(m) {
    mode = m; input.placeholder = m === "line" ? T.phLine : m === "reach" ? T.phReach : T.ph;
    input.setAttribute("aria-label", input.placeholder);
  }
  function menu() {
    clearChoices(); setMode("");
    chips(Object.keys(T.chips).map(function (k) { return [T.chips[k], function () { ask({ pick: k }, T.chips[k]); }]; }).concat([[T.leave, function () { leave(""); }]]));
  }
  var toMenu = function () { return [T.menu, function () { menu(); log.scrollTop = log.scrollHeight; }]; };
  var toTeam = function (q) { return [T.leave, function () { leave(q); }]; };

  function post(url, body) {
    body.lang = lang; busy = true; sendBtn.disabled = true;
    var w = el("div", "ask-b ask-wait", T.wait); log.appendChild(w); log.scrollTop = log.scrollHeight;
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .catch(function () { return { ok: false, j: {} }; })
      .then(function (x) { w.remove(); busy = false; sendBtn.disabled = false; return x; });
  }
  function ask(body, shown) {
    if (busy) return;
    clearChoices(); setMode(""); say(shown, true);
    if (body.text) last.q = body.text;
    post("/api/chat", body).then(function (x) {
      if (!x.ok) { say(x.j.error || T.net); chips([toTeam(last.q), toMenu()]); return; }
      var j = x.j;
      last.intent = j.intent; fix = j.fix;
      if (j.line) return check(j.line, true);
      say(j.reply, false, j.links);
      if (j.ask === "line") { setMode("line"); chips([[T.noLine, function () { leave(last.q); }], toMenu()]); if (!touch()) input.focus(); }
      else if (j.ask === "message") leave(body.text || "", true);
      else if (j.menu) menu();
      else if (j.fix) chips([[T.works, function () { clearChoices(); say(T.works, true); say(T.glad); menu(); }], [T.still, function () { leave(last.q, false, T.still); }, true], toMenu()]);
      else chips(j.leave ? [toTeam(last.q).concat(true), toMenu()] : [toMenu(), toTeam(last.q)]);
    });
  }
  // The end date, with the same answer and limits as /support/check-expiry/.
  function check(line, shown) {
    if (busy) return;
    clearChoices(); setMode(""); if (!shown) say(line, true);
    post("/api/check-expiry", { line: line }).then(function (x) {
      var j = x.j, s = j.status;
      if (!x.ok) { say(j.error || T.net); setMode("line"); chips([toTeam(last.q), toMenu()]); return; }
      last.line = j.line;
      say([j.message, last.intent === "PAID" ? "" : j.renew, j.note].filter(Boolean).join("\n"));   // never "pay" to someone who says they paid
      if (j.ask) { say(T.reach); setMode("reach"); chips([toTeam(last.q), toMenu()]); return; }
      var on = fix && s !== "expired" && s !== "no_plan";
      // They say they paid, but the plan still shows as ended: check again, or the M-Pesa message goes to the team.
      if (!on && last.intent === "PAID") {
        say(T.paidWait);
        chips([[T.again, function () { say(T.again, true); check(j.line, true); }, true], toTeam(last.q), toMenu()]); return;
      }
      if (on && shown) say(T.restart);   // they typed the number with the problem, so they have not read this yet
      if (on) chips([[T.works, function () { clearChoices(); say(T.works, true); say(T.glad); menu(); }], [T.still, function () { leave(last.q || T.still, false, T.still); }, true], toMenu()]);
      else chips([toMenu(), toTeam(last.q)]);
    });
  }
  function reach(phone) {
    clearChoices(); setMode(""); say(phone, true);
    post("/api/update-details", { from: "expiry", line: last.line, phone: phone }).then(function (x) {
      if (!x.ok) { say(x.j.error || T.net); setMode("reach"); chips([toMenu()]); return; }
      say(x.j.message || T.reachOk); menu();
    });
  }
  // A message to the team: what they asked is already filled in.
  function leave(q, quiet, label) {
    if (busy) return;
    clearChoices(); setMode("");
    if (!quiet) say(label || T.leave, true);
    var f = el("form", "ask-form"), m = el("textarea"), p = el("input"), n = el("input"), h = el("input"), e = el("p", "ask-err"), b = el("button", "btn btn-sun", T.fSend);
    [[m, last.intent === "PAID" ? T.fPaid : T.fMsg], [p, T.fPhone], [n, T.fName]].forEach(function (x) { var l = el("label", "", x[1]); l.appendChild(x[0]); f.appendChild(l); });
    m.rows = 3; m.maxLength = 500; m.value = q || ""; p.type = "tel"; p.autocomplete = "tel"; p.maxLength = 20; p.placeholder = "0712 345 678"; n.autocomplete = "name"; n.maxLength = 60;
    h.name = "website"; h.tabIndex = -1; h.autocomplete = "off"; h.hidden = true;
    e.setAttribute("role", "alert"); e.hidden = true; b.type = "submit"; f.noValidate = true;
    f.appendChild(h); f.appendChild(e); f.appendChild(b); log.appendChild(f); chips([toMenu()]);
    if (!quiet) log.scrollTop = log.scrollHeight;   // after an answer, its words stay in view above the form
    if (!touch()) (q ? p : m).focus({ preventScroll: quiet });
    f.onsubmit = function (ev) {
      ev.preventDefault(); if (busy) return;
      b.disabled = true; e.hidden = true;
      post("/api/chat", { message: m.value, phone: p.value, name: n.value, line: last.line, intent: last.intent, website: h.value }).then(function (x) {
        b.disabled = false;
        if (!x.ok) { e.textContent = x.j.error || T.net; e.hidden = false; if (x.j.field) (x.j.field === "phone" ? p : m).focus(); return; }
        clearChoices(); say(m.value.trim(), true); say(x.j.reply); last = { q: "", intent: "", line: "" }; menu();
      });
    };
  }

  function touch() { return window.matchMedia("(pointer:coarse)").matches; }
  function build() {
    box = el("div", "ask"); box.id = "ask"; box.hidden = true;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-label", T.title);
    var head = el("div", "ask-head"), names = el("div"), x = el("button", "ask-x", "×");
    names.appendChild(el("b", "", T.title)); names.appendChild(el("small", "", T.sub));
    x.type = "button"; x.setAttribute("aria-label", T.close); x.onclick = close;
    head.appendChild(names); head.appendChild(x);
    log = el("div", "ask-log"); log.setAttribute("role", "log"); log.setAttribute("aria-live", "polite"); log.tabIndex = 0;
    form = el("form", "ask-in"); input = el("input"); sendBtn = el("button", "btn btn-sun", T.send);
    input.maxLength = 300; input.autocomplete = "off"; input.enterKeyHint = "send"; sendBtn.type = "submit";
    form.appendChild(input); form.appendChild(sendBtn);
    form.onsubmit = function (ev) {
      ev.preventDefault();
      var v = input.value.trim(); if (!v || busy) return;
      input.value = "";
      if (mode) {
        // Words while we wait for a number are a new question.
        var d = v.replace(/\D/g, "");
        if (d.length >= 6 && v.replace(/[\d\s+().-]/g, "").length <= 2) return mode === "line" ? check(v) : reach(v);
        if (/^[\d\s+().-]+$/.test(v)) { say(v, true); say(T.bad); return; }
      }
      ask({ text: v }, v);
    };
    box.appendChild(head); box.appendChild(log); box.appendChild(form);
    box.addEventListener("keydown", function (ev) { if (ev.key === "Escape") close(); });
    document.body.appendChild(box);
  }
  // from: the button or link that was used. pick: the answer to start on, from #ask=PAID.
  function open(from, pick) {
    if (from) opener = from;
    var shown = box && !box.hidden;
    if (!box) {
      build(); box.hidden = false; setMode("");
      if (saved.length) saved.forEach(bubble); else say(T.hello);
      menu();
      log.scrollTop = saved.length > 1 ? log.scrollHeight : 0;
    } else if (shown && !pick) return close();
    box.hidden = false; document.documentElement.classList.add("ask-open");
    if (opener) opener.setAttribute("aria-expanded", "true");
    (touch() ? log : input).focus();
    if (pick) { last = { q: "", intent: "", line: "" }; ask({ pick: pick }, T.chips[pick] || ""); }
  }
  function close() {
    box.hidden = true; document.documentElement.classList.remove("ask-open");
    if (opener) { opener.setAttribute("aria-expanded", "false"); opener.focus(); }
  }
  function dress(b, label) {
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v12H9l-5 4zM8 8.500h8M8 12h5"/></svg>';
    b.appendChild(document.createTextNode(label)); b.setAttribute("role", "button"); b.setAttribute("aria-expanded", "false");
    return b;
  }
  function hashPick(h) { var m = /^#ask(?:=([A-Z_]+))?$/.exec(h || ""); return m ? m[1] || "" : null; }
  dress(btn, T.open);
  var bar = document.querySelector(".mbar");
  if (bar) { var b4 = el("a", "ask-bar"); b4.href = btn.getAttribute("href"); bar.appendChild(dress(b4, T.open)); }
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href*="#ask"]'), pick = a && hashPick(a.hash);
    if (pick === null || !a || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    ev.preventDefault();
    if (box && !box.hidden && !pick && a !== opener) return;   // already open: a plain "ask us" link changes nothing
    open(a, pick);
  });
  // Arrived from an SMS or another page. The hash is taken off, so going back or reloading does not ask again.
  function arrive() {
    var pick = hashPick(location.hash);
    if (pick === null) return;
    history.replaceState(null, "", location.pathname + location.search);
    if (pick || !box || box.hidden) open(btn.offsetParent ? btn : b4 || btn, pick);
  }
  window.addEventListener("hashchange", arrive);
  arrive();
})();
