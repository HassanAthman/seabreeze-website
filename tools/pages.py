#!/usr/bin/env python3
"""Build the area pages (public/airtel-5g/SLUG/) from tools/coverage.py and
refresh the shared footer, coverage list, structured data and sitemap.

Town pages marked keep=True (Malindi, Mpeketoni, Voi) are hand written and
only get the shared parts refreshed. Run `python3 tools/art.py` afterwards
to draw the maps.
"""
import hashlib, json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from coverage import AREAS, GROUPS, chip_label
from support import G as _SG, contact_block, sms_band
SUPPORT_SLUGS = list(_SG)

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
SITE = "https://seabreezedata.co.ke"
TEMPLATE = PUB / "airtel-5g" / "voi" / "index.html"

def join(items):
    return ", ".join(items[:-1]) + " and " + items[-1] if len(items) > 1 else items[0]

def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace('"', "&quot;")

NAV = [("/#renew", "Renew"), ("/get-airtel-5g/", "Get 5G"), ("/lipa-mdogo-mdogo/", "Lipa Mdogo Mdogo"),
       ("/internet-tv/", "Internet TV"), ("/support/", "Support"), ("/sms/", "SMS alerts"), ("/about/", "About us"), ("/contact/", "Contact"),
       ("/we-are-hiring/#apply", "Become an agent")]
MENU_BTN = ('<button class="menu-btn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="mainnav">'
            '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" '
            'stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>')
FOOT_COLS = [
    ("Pay and renew", [("/renew-airtel-5g/", "Renew through Paybill 4129691"), ("/lipa-mdogo-mdogo/", "Lipa Mdogo Mdogo"),
                       ("/get-airtel-5g/", "Get Airtel 5G at home"), ("/#get5g", "Packages and prices")]),
    ("Help", [("/support/", "Help centre"), ("/support/change-wifi-password/", "Change your WiFi name and password"),
              ("/support/paid-no-internet/", "Paid but no internet"), ("/support/check-expiry/", "Check your expiry date"),
              ("/update-details/", "Update your details"), ("/sms/", "SMS reminders: join or stop"), ("/#faq", "Common questions")]),
    ("Company", [("/about/", "About us"), ("/about/#services", "Our services"), ("/internet-tv/", "Internet TV"), ("/coverage/", "Coverage areas"),
                 ("/contact/", "Contact us"), ("/contact/#float", "Airtel Money float"), ("/we-are-hiring/", "We are hiring"), ("/privacy/", "Privacy"), ("/terms/", "Terms and Airtel disclaimer")]),
]

def nav_html(path):
    """Main menu, the same on every page; the current page is marked."""
    items = []
    for href, label in NAV:
        cls = ' class="nav-sms"' if href == "/sms/" else ""
        cur = ' aria-current="page"' if href == path else ""
        items.append(f'<a{cls} href="{href}"{cur}>{label}</a>')
    return '<nav class="links" id="mainnav" aria-label="Main">\n      ' + "".join(items) + "\n    </nav>"

def footer_html():
    cols = "".join(f'<nav class="fcol" aria-label="{h}"><b>{h}</b>' + "".join(f'<a href="{u}">{t}</a>' for u, t in links) + "</nav>"
                   for h, links in FOOT_COLS)
    return ('<!--foot--><div>Head office: Malindi, Kilifi County. Agents across the Coast, Nairobi, the Rift Valley and western Kenya.</div>\n'
            f'    <div class="fcols">{cols}</div>\n'
            '    <p class="f-legal">Airtel 5G products and services are provided by Airtel Kenya. Airtel terms and conditions apply. '
            'Seabreeze Data Ventures Ltd is an authorised Airtel partner: we collect payments through Paybill 4129691 and remit them in full to Airtel. <a href="/terms/">Terms</a></p><!--/foot-->')

def coverage_html():
    """Homepage: one tidy 'find your area' picker instead of a wall of town names."""
    groups = "".join(f'<optgroup label="{g}">' + "".join(f'<option value="/airtel-5g/{s}/">{esc(chip_label(s))}</option>' for s in slugs) + "</optgroup>"
                     for g, slugs in GROUPS)
    return ('<div class="areafind"><label for="areaSel">Find your area</label><div class="af-row">'
            f'<select id="areaSel"><option value="">Choose your county or town</option>{groups}</select>'
            '<a class="btn btn-ghost" href="/coverage/">See all areas</a></div></div>')

def coverage_full_html():
    """Coverage page: one card per region with plain links."""
    cards = []
    for g, slugs in GROUPS:
        links = "".join(f'<a{" class=\"hq\"" if s == "malindi" else ""} href="/airtel-5g/{s}/">{esc(chip_label(s))}</a>' for s in slugs)
        cards.append(f'<div class="region"><h3>{g}</h3><div class="rlinks">{links}</div></div>')
    return '<div class="regions">' + "".join(cards) + "</div>"

def area_served():
    names = []
    for _g, slugs in GROUPS:
        for s in slugs:
            a = AREAS[s]
            names.append(a["name"] + " County" if a["kind"] == "county" else a["name"])
    return names + ["Kenya"]

def shared(html, path="/"):
    """Menu, footer, coverage list and areaServed, on every page."""
    if "<!--foot-->" in html:
        html = re.sub(r'<!--foot-->.*?<!--/foot-->', lambda m: footer_html(), html, flags=re.S)
    else:
        html = re.sub(r'<div>Head office: Malindi.*?</nav></div>', lambda m: footer_html(), html, flags=re.S)
    # the "Ask us" chat, on every page (its button, .wa until 26 Dec 2026, opened WhatsApp)
    html = re.sub(r'<a class="wa"[^>]*>.*?</a>', '<a class="ask-btn" href="/support/#ask">Ask us</a>', html, flags=re.S)
    if 'class="ask-btn"' in html and "/chat.js" not in html:
        html = html.replace("</body>", '<script src="/chat.js" defer></script>\n</body>', 1)
    # bust browser caches when the stylesheet or script changes, so new pages never show with old styles
    for asset in ("styles.css", "app.js", "support.js", "guide3d.js", "tv3d.js", "expiry.js", "chat.js"):
        v = hashlib.md5((PUB / asset).read_bytes()).hexdigest()[:8]
        html = re.sub(rf'(["\'])/{re.escape(asset)}(\?v=\w+)?\1', lambda m: f'{m.group(1)}/{asset}?v={v}{m.group(1)}', html)
    html = re.sub(r'<!--smsans-->.*?<!--/smsans-->', lambda m: "<!--smsans-->" + sms_band() + "<!--/smsans-->", html, flags=re.S)
    # "Still need help?" band above the footer, the same on every page
    html = re.sub(r'<!--help-->.*?<!--/help-->\n?', "", html, flags=re.S)
    html = html.replace("<footer>", "<!--help-->" + contact_block() + "<!--/help-->\n<footer>", 1)
    html = html.replace('<b style="color:var(--ink)">Seabreeze Data Ventures Ltd</b>', '<b class="f-name">Seabreeze Data Ventures Ltd</b>')
    html = re.sub(r'<nav class="links"[^>]*>.*?</nav>', lambda m: nav_html(path), html, flags=re.S)
    if 'class="menu-btn"' not in html:
        html = re.sub(r'(<a class="btn btn-sun btn-sm"[^>]*>[^<]*</a>)', lambda m: m.group(1) + "\n    " + MENU_BTN, html, count=1)
    html = re.sub(r'<!--cov-->.*?<!--/cov-->', lambda m: f"<!--cov-->{coverage_html()}<!--/cov-->", html, flags=re.S)
    html = re.sub(r'<!--covfull-->.*?<!--/covfull-->', lambda m: f"<!--covfull-->{coverage_full_html()}<!--/covfull-->", html, flags=re.S)
    html = html.replace('<a href="/#coverage">Coverage</a>', '<a href="/coverage/">Coverage</a>')
    html = re.sub(r'"areaServed": \[[^\]]*\]', lambda m: '"areaServed": ' + json.dumps(area_served()), html)
    return html

def county_page(slug, tpl):
    a = AREAS[slug]
    name, towns = a["name"], a["towns"]
    place = a.get("title_place", f"{name} County")
    whole = f"the whole of {name} County"
    title = f"Airtel 5G Home Internet in {place} | Seabreeze 5G"
    desc = (f"Airtel 5G Smart Connect home WiFi across {whole}: {', '.join(towns[:4])} and more. "
            "From KES 1,999 per month, unlimited data. Renew through M-Pesa Paybill 4129691.")
    lead = (f"Unlimited home and office WiFi across {whole}, including {join(towns)}. "
            "Installed by Airtel-trained and approved installers. Renew any time through M-Pesa Paybill 4129691.")
    faq = [
        (f"Is Airtel 5G available in {name} County?",
         f"Our agents serve {whole}, including {join(towns[:5])}. The service runs on the Airtel network: 5G where Airtel has it and 4G, which covers most of Kenya, elsewhere."
         " Tell us your estate and nearest landmark on this website and we check the Airtel signal before you pay. Airtel terms and conditions apply."),
        (f"How much is Airtel 5G home internet in {name} County?",
         "KES 1,999 for 15 Mbps or KES 2,999 for 40 Mbps every 30 days, with unlimited data (1,000 GB fair use). "
         "90 and 180-day plans are cheaper per month."),
        (f"How do I renew Airtel 5G in {name} County?",
         "M-Pesa, Lipa na M-Pesa, Pay Bill, business number 4129691, account number = your Airtel 5G line number, "
         "then your package amount. Any phone works."),
    ]
    h1_place = (f"<em>{esc(place.split(' and ')[0])}</em> and {esc(place.split(' and ')[1])} County"
                if "title_place" in a else f"<em>{esc(name)}</em> County")
    url = f"{SITE}/airtel-5g/{slug}/"

    head_end = tpl.index("<main id=\"top\">")
    foot_start = tpl.index("</main>")
    head, foot = tpl[:head_end], tpl[foot_start:]
    head = re.sub(r"<title>.*?</title>", f"<title>{esc(title)}</title>", head)
    for key in ("description", "og:description"):
        head = re.sub(rf'(<meta (?:name|property)="{key}" content=")[^"]*"', lambda m: m.group(1) + esc(desc) + '"', head)
    head = re.sub(r'(<meta property="og:title" content=")[^"]*"', lambda m: m.group(1) + esc(title) + '"', head)
    head = head.replace(f"{SITE}/airtel-5g/voi/", url).replace("/og/town-voi.png", f"/og/town-{slug}.png")
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": t}} for q, t in faq]}
    head = re.sub(r'<script type="application/ld\+json">\{"@context": "https://schema.org", "@type": "FAQPage".*?</script>',
                  lambda m: '<script type="application/ld+json">' + json.dumps(faq_ld) + "</script>", head, flags=re.S)
    head = re.sub(r'\n?<link rel="alternate" hreflang=[^>]+>', "", head)
    chips = "".join(f"<span>{esc(t)}</span>" for t in towns)
    note = f'<p style="color:var(--muted);margin-top:12px">{esc(a["note"])}</p>' if a.get("note") else ""
    body = f'''<main id="top">
<section class="hero">
  <div class="wrap">
    <div>
      <div class="crumbs"><a href="/">Home</a> / <a href="/#coverage">Coverage</a> / {esc(name)} County</div>
      <div class="eyebrow" style="color:var(--sun)">Whole of {esc(name)} County</div>
      <h1 style="margin-top:12px">Airtel 5G home internet in {h1_place}</h1>
      <p class="lead">{esc(lead)}</p>
      <div class="ctas">
        <a class="btn btn-sun" href="/get-airtel-5g/">Get Airtel 5G here</a>
        <a class="btn btn-ghost" href="/renew-airtel-5g/">How to renew</a>
      </div>
    </div>
    <div class="town-map"><!--art:area-{slug}--><!--/art:area-{slug}--></div>
  </div>
</section>
<section>
  <div class="wrap">
    <div class="eyebrow">Areas we cover</div>
    <h2 style="margin-top:8px">All of {esc(name)} County</h2>
    <div class="areas">{chips}</div>
    {note}
    <p style="color:var(--muted);margin-top:12px">Your area not listed? Our agents serve anywhere in Kenya with Airtel network coverage. Tell us your estate and nearest landmark on this website and we check the Airtel signal before you pay. Airtel terms and conditions apply.</p>
  </div>
</section>
<section style="padding-top:0">
  <div class="wrap">
    <div class="eyebrow">Packages in {esc(name)} County</div>
    <h2 style="margin-top:8px">Same Airtel prices, local help</h2>
'''
    plans_start = tpl.index('    <div class="plans"')
    plans_end = tpl.index("</section>", plans_start)
    body += tpl[plans_start:plans_end] + "</section>\n"
    body += f'''<section id="faq" style="padding-top:0">
  <div class="wrap">
    <h2>Questions from {esc(name)} County</h2>
    <div class="faq">
'''
    for i, (q, t) in enumerate(faq):
        body += f'      <details{" open" if i == 0 else ""}><summary>{esc(q)}</summary><p>{esc(t)}</p></details>\n'
    body += "    </div>\n  </div>\n</section>\n"
    return head + body + foot

def sitemap():
    urls = ["/", "/get-airtel-5g/", "/renew-airtel-5g/", "/lipa-mdogo-mdogo/", "/sms/", "/contact/", "/we-are-hiring/", "/update-details/", "/support/", "/about/", "/coverage/", "/privacy/", "/terms/", "/internet-tv/"] + [f"/support/{s}/" for s in SUPPORT_SLUGS] + [f"/airtel-5g/{s}/" for _g, ss in GROUPS for s in ss]
    langs = [p.name for p in PUB.iterdir() if p.is_dir() and p.name in ("sw", "it")]
    translated = []
    for lang in langs:
        for u in urls:
            if (PUB / lang / u.strip("/") / "index.html").exists() or (u == "/" and (PUB / lang / "index.html").exists()):
                translated.append(f"/{lang}{u}")
    lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls + translated:
        lines.append(f"  <url><loc>{SITE}{u}</loc><lastmod>2026-11-25</lastmod></url>")
    lines.append("</urlset>")
    (PUB / "sitemap.xml").write_text("\n".join(lines) + "\n")

def main():
    tpl = TEMPLATE.read_text()
    for slug, a in AREAS.items():
        out = PUB / "airtel-5g" / slug / "index.html"
        if a.get("keep"):
            html = out.read_text()
            html = re.sub(r"<!--art:town-([\w-]+)-->.*?<!--/art:town-\1-->", lambda m: f"<!--art:area-{m.group(1)}--><!--/art:area-{m.group(1)}-->", html, flags=re.S)
        else:
            html = county_page(slug, tpl)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(html)
    for f in PUB.rglob("*.html"):
        if f.parts[len(PUB.parts)] in ("sw", "it"):
            continue
        h = f.read_text()
        rel = f.relative_to(PUB).as_posix()
        n = shared(h, "/" + rel[: -len("index.html")] if rel.endswith("index.html") else "")
        if n != h:
            f.write_text(n)
    sitemap()
    print("area pages:", len(AREAS))

if __name__ == "__main__":
    main()
