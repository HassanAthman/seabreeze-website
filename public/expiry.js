// "Check when your plan ends" (/support/check-expiry/): asks /api/check-expiry and shows
// the answer. The server sends the text in the page language. ?line=0712345678 pre-fills
// the number and checks it straight away (for links in SMS and WhatsApp).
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
  function check() {
    var line = f.line.value.trim();
    if (!line) { show("error", T.empty); f.line.focus(); return; }
    btn.disabled = true; show("wait", T.wait);
    fetch("/api/check-expiry", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ line: line, lang: lang, website: f.website.value }) })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return { ok: res.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok) return show("error", x.j.error || T.net);
        show(x.j.status, x.j.message, x.j.renew, x.j.note);
      })
      .catch(function () { show("error", T.net); })
      .finally(function () { btn.disabled = false; });
  }
  f.addEventListener("submit", function (ev) { ev.preventDefault(); check(); });
  var q = new URLSearchParams(location.search).get("line");
  if (q) { f.line.value = q.slice(0, 30); check(); }
})();
