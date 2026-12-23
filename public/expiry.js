// "Check when your plan ends" (/support/check-expiry/): asks /api/check-expiry and shows
// the answer. The server sends the text in the page language. ?line=0712345678 pre-fills
// the number and checks it straight away (for links in SMS and WhatsApp). After the
// answer a short chat asks how we can reach and help them.
(function () {
  var f = document.getElementById("xcForm");
  if (!f) return;
  var out = document.getElementById("xcOut"), btn = f.querySelector("button");
  var lang = (document.documentElement.lang || "en").slice(0, 2);
  var T = {
    en: { empty: "Please enter your Airtel 5G number.", wait: "Checking…", net: "No connection. Please try again or SMS EXPIRY to 0734 782 203." },
    sw: { empty: "Tafadhali andika namba yako ya Airtel 5G.", wait: "Tunaangalia…", net: "Hakuna mtandao. Jaribu tena au tuma SMS EXPIRY kwa 0734 782 203." },
    it: { empty: "Inserisci il tuo numero Airtel 5G.", wait: "Verifica in corso…", net: "Nessuna connessione. Riprova o invia un SMS con EXPIRY al 0734 782 203." }
  }[lang] || null;
  T = T || { empty: "Please enter your Airtel 5G number.", wait: "Checking…", net: "No connection. Please try again or SMS EXPIRY to 0734 782 203." };
  function show(state, msg, renew, note) {
    out.hidden = false;
    out.className = "xc-out xc-" + state;
    out.querySelector(".xc-msg").textContent = msg || "";
    var r = out.querySelector(".xc-renew"), n = out.querySelector(".xc-note");
    r.textContent = renew || ""; r.hidden = !renew;
    n.textContent = note || ""; n.hidden = !note;
  }
  // ---- The chat after the answer (Hassan 23 Dec): one question at a time, each can be skipped, and
  // every answer is saved as it is given. Number and town only when we cannot reach them yet.
  var chat = document.getElementById("xcChat"), line = "", run = 0;
  var C = {
    en: { phone: "By the way, which number can we reach you on? The phone you carry with you, not the router.", phoneEx: "e.g. 0712 345 678", send: "Send", skip: "Not now",
      town: "And where do you enjoy your 5G? Your town or county is fine.", townEx: "e.g. Malindi", townOk: function (t) { return t + ", lovely!"; },
      help: "One last thing: is there anything we can do to make your internet better?",
      chips: { good: "All good, thanks", slow: "It is slow", drops: "It keeps dropping", reach: "WiFi does not reach everywhere", off: "No internet now", other: "Something else" },
      sorry: "Sorry about that, and thank you for telling us. When does it happen, or what do you notice?", listen: "We are listening. Tell us in your own words.", textEx: "Type here", done: "That is all",
      good: "That makes our day! Enjoy your 5G. We are on 0734 782 203 whenever you need us.",
      reach: "Thank you! Someone from our team will look into it and get back to you.", noReach: "Thank you! We will look into it. If you would like us to get back to you, WhatsApp us on 0734 782 203.",
      bye: "No problem at all. We are on 0734 782 203 whenever you need us." },
    sw: { phone: "Kwa njia, tukupate kwa namba gani? Simu unayotembea nayo, si ya router.", phoneEx: "mfano 0712 345 678", send: "Tuma", skip: "Si sasa",
      town: "Na unafurahia 5G yako wapi? Mji au kaunti yako inatosha.", townEx: "mfano Malindi", townOk: function (t) { return t + ", safi sana!"; },
      help: "Jambo la mwisho: kuna chochote tunachoweza kufanya ili intaneti yako iwe bora zaidi?",
      chips: { good: "Iko sawa, asante", slow: "Iko polepole", drops: "Inakatika katika", reach: "WiFi haifiki kila mahali", off: "Hakuna intaneti sasa", other: "Jambo lingine" },
      sorry: "Pole sana, na asante kwa kutuambia. Inatokea wakati gani, au unaona nini?", listen: "Tunakusikiliza. Tuambie kwa maneno yako.", textEx: "Andika hapa", done: "Ni hayo tu",
      good: "Umetufurahisha! Furahia 5G yako. Tuko kwa 0734 782 203 wakati wowote ukituhitaji.",
      reach: "Asante! Mmoja wetu ataliangalia na kukujibu.", noReach: "Asante! Tutaliangalia. Ukitaka tukujibu, tutumie WhatsApp 0734 782 203.",
      bye: "Hakuna shida. Tuko kwa 0734 782 203 wakati wowote ukituhitaji." },
    it: { phone: "A proposito, a quale numero possiamo contattarti? Il telefono che porti con te, non il router.", phoneEx: "es. 0712 345 678", send: "Invia", skip: "Non ora",
      town: "E dove ti godi il tuo 5G? Basta la città o la contea.", townEx: "es. Malindi", townOk: function (t) { return t + ", che bello!"; },
      help: "Un'ultima cosa: possiamo fare qualcosa per migliorare il tuo internet?",
      chips: { good: "Tutto bene, grazie", slow: "È lento", drops: "Cade spesso", reach: "Il WiFi non arriva ovunque", off: "Ora non c'è internet", other: "Altro" },
      sorry: "Ci dispiace, e grazie per avercelo detto. Quando succede, o che cosa noti?", listen: "Ti ascoltiamo. Raccontaci con parole tue.", textEx: "Scrivi qui", done: "È tutto",
      good: "Ci fai felici! Goditi il tuo 5G. Siamo allo 0734 782 203 quando ti serviamo.",
      reach: "Grazie! Una persona del nostro team se ne occuperà e ti risponderà.", noReach: "Grazie! Ce ne occuperemo. Se vuoi una risposta, scrivici su WhatsApp allo 0734 782 203.",
      bye: "Nessun problema. Siamo allo 0734 782 203 quando ti serviamo." }
  };
  C = C[lang] || C.en;
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function say(txt, me) { chat.appendChild(el("p", "xc-bub" + (me ? " xc-me" : ""), txt)); }
  function post(url, body) {
    body.line = line; body.lang = lang;
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .catch(function () { return { ok: false, j: {} }; });
  }
  // One question with a text box. send(value) resolves to an error text, or nothing when saved.
  function ask(q, o) {
    var mine = run, w = el("form", "xc-reply"), row = el("div", "xc-row"), i = el(o.long ? "textarea" : "input"), b = el("button", "btn btn-sun", C.send), k = el("button", "xc-skip", o.skip || C.skip), e = el("p", "xc-err");
    say(q);
    w.noValidate = true; i.placeholder = o.ex; i.maxLength = o.max; i.setAttribute("aria-label", q); if (o.long) i.rows = 3; if (o.tel) { i.inputMode = "tel"; i.autocomplete = "tel"; }
    b.type = "submit"; k.type = "button"; e.setAttribute("role", "alert"); e.hidden = true;
    if (o.long) { w.appendChild(i); w.appendChild(b); } else { row.appendChild(i); row.appendChild(b); w.appendChild(row); }
    w.appendChild(e); w.appendChild(k); chat.appendChild(w);
    if (o.focus) i.focus();
    k.onclick = function () { w.remove(); o.next(""); };
    w.onsubmit = function (ev) {
      ev.preventDefault();
      var v = i.value.trim(); if (!v) { i.focus(); return; }
      b.disabled = true; e.hidden = true;
      o.send(v).then(function (err) {
        if (mine !== run) return;
        if (err) { b.disabled = false; e.textContent = err; e.hidden = false; return; }
        w.remove(); say(v, true); o.next(v);
      });
    };
  }
  function askPhone(status) {
    ask(C.phone, { ex: C.phoneEx, max: 20, tel: true,
      send: function (v) { return post("/api/update-details", { from: "expiry", phone: v }).then(function (x) { if (!x.ok) return x.j.error || T.net; C.got = x.j.message; }); },
      next: function (v) { if (v) { say(C.got); askTown(status); } else askHelp(status); } });
  }
  function askTown(status) {
    ask(C.town, { ex: C.townEx, max: 60, focus: true,
      send: function (v) { return post("/api/expiry-feedback", { town: v }).then(function (x) { if (!x.ok) return T.net; }); },
      next: function (v) { if (v) say(C.townOk(v)); askHelp(status); } });
  }
  function askHelp(status) {
    var mine = run, w = el("div", "xc-chips");
    say(C.help);
    ["good", "slow", "drops", "reach", "off", "other"].forEach(function (key) {
      if (key === "off" && (status === "expired" || status === "no_plan")) return;   // the plan ended: that is why
      var b = el("button", "", C.chips[key]); b.type = "button";
      b.onclick = function () {
        w.remove(); say(C.chips[key], true);
        if (key === "good") return say(C.good);
        // Saved at once, so it reaches us even when nothing more is typed.
        var first = key === "other" ? Promise.resolve(null) : post("/api/expiry-feedback", { help: key });
        ask(key === "other" ? C.listen : C.sorry, { ex: C.textEx, max: 500, long: true, focus: true, skip: key === "other" ? C.skip : C.done,
          send: function (v) { return first.then(function () { return post("/api/expiry-feedback", { help: key, text: v }); }).then(function (x) { if (!x.ok) return T.net; first = Promise.resolve(x); }); },
          next: function (v) { first.then(function (x) { if (mine !== run) return; if (!v && !x) return say(C.bye); if (!x.ok) return say(T.net); say(x.j.reachable ? C.reach : C.noReach); }); } });
      };
      w.appendChild(b);
    });
    chat.appendChild(w);
  }
  function talk(j) {
    if (j.status === "not_found" && !j.ask) return;   // the number was wrong: they try another one
    line = j.line; chat.hidden = false;
    if (j.ask) askPhone(j.status); else askHelp(j.status);
  }
  function check() {
    var line = f.line.value.trim();
    if (!line) { show("error", T.empty); f.line.focus(); return; }
    run++; chat.hidden = true; chat.textContent = ""; btn.disabled = true; show("wait", T.wait);
    fetch("/api/check-expiry", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ line: line, lang: lang, website: f.website.value }) })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return { ok: res.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok) return show("error", x.j.error || T.net);
        show(x.j.status, x.j.message, x.j.renew, x.j.note);
        talk(x.j);
      })
      .catch(function () { show("error", T.net); })
      .finally(function () { btn.disabled = false; });
  }
  f.addEventListener("submit", function (ev) { ev.preventDefault(); check(); });
  var q = new URLSearchParams(location.search).get("line");
  if (q) { f.line.value = q.slice(0, 30); check(); }
})();
