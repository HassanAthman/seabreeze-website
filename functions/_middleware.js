// Runs before every request on the Pages project (Cloudflare Pages Function middleware).
//
// Google should see one address per page: https://seabreezedata.co.ke/...
// The same site also answers on www.seabreezedata.co.ke and on the Pages
// address seabreeze-management.pages.dev, which Google would treat as copies.
// Send those to the main domain with a permanent (301) redirect, keeping the
// path and query. Pull request previews (<hash>.seabreeze-management.pages.dev)
// keep working but tell search engines not to index them.
//
// Old or guessed addresses that would otherwise be "Not found (404)" in Google
// Search Console are sent to the right page here. This lives in code, not in a
// public/_redirects file, because Cloudflare does not apply _redirects to
// requests that pass through Functions (and this middleware sees every request).

const MAIN = "seabreezedata.co.ke";
const MOVE = new Set(["www.seabreezedata.co.ke", "seabreeze-management.pages.dev"]);

// Paths are matched lower-case, with the trailing slash removed.
// Folders that have no page of their own, plus common addresses people or
// Google try on a business site. Language folders (/sw, /it) are added below.
const ALIASES = {
  "/airtel-5g": "/coverage/",
  "/home": "/",
  "/index.php": "/",
  "/en": "/",
  "/about-us": "/about/",
  "/aboutus": "/about/",
  "/contact-us": "/contact/",
  "/contacts": "/contact/",
  "/contactus": "/contact/",
  "/services": "/#services",
  "/renew": "/renew-airtel-5g/",
  "/pay": "/renew-airtel-5g/",
  "/paybill": "/renew-airtel-5g/",
  "/get-5g": "/get-airtel-5g/",
  "/apply": "/get-airtel-5g/",
  "/coverage-areas": "/coverage/",
  "/help": "/support/#ask",   // the help link in our SMS: opens the chat (Hassan 26 Dec 2026)
  "/expiry": "/support/check-expiry/",
  "/check-expiry": "/support/check-expiry/",
  "/expiry-date": "/support/check-expiry/",
  "/faq": "/support/",
  "/careers": "/we-are-hiring/",
  "/jobs": "/we-are-hiring/",
  "/privacy-policy": "/privacy/",
  "/iptv": "/internet-tv/",
  "/tv": "/internet-tv/",
  "/lipa-mdogo": "/lipa-mdogo-mdogo/",
  "/brand": "/",
  "/og": "/",
};
const LANG_ALIASES = ["/airtel-5g", "/home", "/about-us", "/contact-us", "/renew", "/help", "/faq", "/lipa-mdogo", "/expiry", "/check-expiry"];
for (const lang of ["/sw", "/it"]) {
  for (const from of LANG_ALIASES) ALIASES[lang + from] = lang + ALIASES[from];
}

function redirect(url, status) {
  return new Response(null, { status, headers: { Location: url, "Cache-Control": "public, max-age=3600" } });
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const host = url.hostname.toLowerCase();
  const isRead = context.request.method === "GET" || context.request.method === "HEAD";

  if (MOVE.has(host)) {
    url.hostname = MAIN;
    url.protocol = "https:";
    url.port = "";
    // 308 keeps a form POST a POST; plain page visits get the classic 301.
    return Response.redirect(url.toString(), isRead ? 301 : 308);
  }

  if (isRead && !url.pathname.startsWith("/api/") && !url.pathname.startsWith("/r/")) {
    const path = url.pathname;
    const key = path.toLowerCase().replace(/\/+$/, "") || "/";
    const alias = ALIASES[key];
    if (alias) {
      return redirect(new URL(alias, url).toString() + (alias.includes("#") ? "" : url.search), 301);
    }
    // /Airtel-5G/Malindi/ -> /airtel-5g/malindi/ (all real page addresses are lower case).
    if (/[A-Z]/.test(path)) {
      return redirect(url.origin + path.toLowerCase() + url.search, 301);
    }
    // The not-found page itself must answer 404, never 200, so Google never indexes it.
    if (key === "/404" || key === "/404.html") {
      const res = await context.next();
      const out = new Response(res.body, { status: 404, headers: res.headers });
      out.headers.set("X-Robots-Tag", "noindex");
      return out;
    }
  }

  const res = await context.next();
  if (host.endsWith(".pages.dev")) {
    const out = new Response(res.body, res);
    out.headers.set("X-Robots-Tag", "noindex");
    return out;
  }
  return res;
}
