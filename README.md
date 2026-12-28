# Seabreeze Data Ventures website

Public website for Seabreeze Data Ventures Ltd (Malindi, Kenya), an authorised Airtel Kenya Enterprise Solution Partner. It is a plain static site with no build step, hosted on Cloudflare Pages. The site files live in `public/`.

## Pages

| Path | Purpose |
| --- | --- |
| `/` | Home: renew on Paybill 4129691, offers, packages, services, coverage, enquiry form (becomes a support ticket), FAQ |
| `/renew-airtel-5g/` | "How to pay Airtel 5G with M-Pesa" page for search traffic |
| `/support/` | Help centre: searchable step-by-step guides (WiFi name and password, renewals, no internet, expiry date, safety), interactive 3D router (`guide3d.js`) and a WiFi settings phone walkthrough. Each guide has its own link, e.g. `/support/#change-wifi-password`, which opens that guide |
| `/coverage/` | All coverage areas grouped by region (Coast, Nairobi, Rift Valley, Western), area picker and maps. The homepage shows a compact picker instead of the full list, and the footer links here instead of listing every town |
| `/internet-tv/` | Internet TV (IPTV) annual plan, sold through the chat. Kept deliberately generic until the provider's licensing is confirmed: no channel, broadcaster or league names, no logos, no prices, and a terms section (`#terms`). The hero animation is `tv3d.js`, a 15-second canvas loop with a pause button that stops off screen and for reduced motion |
| `/about/` | About Seabreeze Data Ventures Ltd: who we are, services, promise, agents |
| `/airtel-5g/<town>/` | One page per town where Seabreeze has agents |
| `/update-details/` | Clients send their 5G line, name and SMS phone; staff verify and approve in CBriz > Website Approvals |
| `404.html` | Not-found page |

Shared files: `styles.css`, `app.js`, `favicon.svg`, `og.png` (link preview image), `sitemap.xml`, `robots.txt`, `_headers` (Cloudflare security and caching headers).

## Deploying on Cloudflare

The site is served by the Cloudflare Pages project `seabreeze-management`, connected to this repository. `wrangler.jsonc` sets its build output directory to `public/` (Cloudflare reads it from the file, so the dashboard field is locked). There is no build command. Every merge to `main` deploys automatically and each pull request gets a preview link.

Custom domains `seabreezedata.co.ke` and `www.seabreezedata.co.ke` are added under the project's Custom domains tab.

If Cloudflare shows "This project is disconnected from your Git account", reinstall or reconfigure the Cloudflare Workers and Pages app in GitHub (Settings > Applications) so it can access this repository.

## SMS preferences form

`/sms/` lets clients join or stop renewal reminders and offers. It posts to `functions/api/sms-preferences.js` (a Pages Function), which writes to the shared CBriz D1 database through the `DB` binding in `wrangler.jsonc`. The tables come from cbriz-dashboard `migrations/007_sms_preferences.sql`, which must be run in the D1 console before this goes live. The cbriz-sms-sender worker checks `sms_preferences` before every reminder or marketing SMS. Payment receipts are always sent.

## Update details form

`/update-details/` (also `/sw/` and `/it/`) posts to `functions/api/update-details.js`, which saves the client's line, name and SMS phone in `website_client_updates` (cbriz-dashboard `migrations/012_website_client_updates.sql`, run it in the D1 console first) and queues an SMS alert to 0782 998 842 and 0734 782 203 (setting `website_update_alert_phones`) through `sms_outbox`. Nothing in the client database changes until staff approve it in CBriz > Website Approvals. A link `?line=0712345678` pre-fills the line.

## "Ask us" chat

Every page has a chat (`public/chat.js`, added by `tools/pages.py`). It is where every help button leads: any link to `/support/#ask` opens it on the spot, `/support/#ask=PAID` starts on that answer (names are the keys of `ANSWERS`), and SMS use the short link `seabreezedata.co.ke/help`. **Do not put a phone or WhatsApp number on a page as the way to get help** (Hassan, 26 Dec 2026): numbers to call are only on Contact, the safety guide, the legal pages and the new-connection steps, where we call the client. 0734 782 203 also stays next to the SMS words (EXPIRY, PAID, STOP...), which the bot answers by itself. It posts to `functions/api/chat.js`; the questions it knows and what it says, in English, Kiswahili and Italian, are in `functions/lib/chat-answers.js`. It uses no AI service, so it costs nothing per question. **When a price, offer or rule changes on the site, change it there too.** After its own answers it uses the ones approved in CBriz > Client Questions. The end date of a line comes from `/api/check-expiry`. Anything else becomes a message to the team: a support ticket (channel `WEBSITE`) in CBriz. Questions it could not answer are kept in `website_chat` without phone numbers. Tests: `node --test tests/chat.test.mjs`.

## Domain

Old or guessed addresses (for example `/airtel-5g/`, `/contact-us`, upper-case town links) are redirected to the right page in `functions/_middleware.js`, which also makes `/404` answer with a real 404. Add new redirects there, not in a `_redirects` file: Cloudflare ignores `_redirects` when Functions run.


All page addresses (canonical links, sitemap, share links, Google data) use `https://seabreezedata.co.ke`. If the domain ever changes, replace that text in every file and resubmit `sitemap.xml` in Google Search Console.

## Things to keep current

- Prices are official Airtel prices only (no discount offers).
- New connections (Hassan, 21 Dec 2026): the client pays Airtel directly through Airtel's payment link, never Paybill 4129691, and Airtel sets the amount, so the site quotes no new-connection amount or connection fee. Flow: details (email required, ours if none; phone must be Airtel, or on WhatsApp with internet so Airtel can send the OTP there) > we start the Airtel request > OTP to us within a minute > payment link (paying number, then PIN) > installer on the ticket > signal check, second OTP, original ID > 5G number > happy code only if satisfied, else Airtel reverses the payment > client sends us the 5G number. Shown on /get-airtel-5g/, the home page FAQ, Lipa Mdogo Mdogo FAQ, area pages and `tools/support.py`.
- Package prices: home page, town pages and the Google data in each page's head.
- Contact numbers: WhatsApp Business 0782 998 842, office 0782 998 842.
- Safaricom line 0720 499 691 (Hassan, 28 Dec 2026): it is an official Seabreeze number, for clients who can only call Safaricom cheaply. Wherever a page lists our numbers (Contact, the safety guide, the legal pages, the new-connection steps), 0720 499 691 is listed too.

## Artwork

All artwork is original and drawn as SVG in `tools/art.py` (logo, coverage
map, Lipa Mdogo Mdogo meter, agent network, icons). It uses the site's
colour variables, so it follows light and dark mode. After changing it, run
`python3 tools/art.py` to re-insert it into the pages between
`<!--art:NAME-->` markers.

Share images (`public/og/*.png`, shown when a page link is posted on
WhatsApp, Facebook or X) are made by `tools/cards.py`, which also makes
WhatsApp status and post cards and Google Business Profile images:

    python3 tools/cards.py /tmp/cards && node tools/render.js /tmp/cards

Copy `/tmp/cards/og/NAME_1200x630.png` to `public/og/NAME.png` to update
the site.

## Menu and footer

The main menu (`NAV`), the phone menu button and the footer link columns (`FOOT_COLS`) are defined once in `tools/pages.py` and written into every page by `tools/build.sh`. Edit them there, not in the pages. On phones the language buttons sit inside the menu.

## Coverage areas and languages

- `tools/coverage.py` lists every county and town page, the map pins and
  the homepage groups. Add an area there.
- `i18n/sw.json` and `i18n/it.json` hold the Kiswahili and Italian text,
  keyed by the English text. `_patterns` translates the generated area pages.
- After any change, run `tools/build.sh`. It regenerates the area pages,
  maps, `/sw/` and `/it/` pages and the sitemap, and stops if an English
  sentence has no translation (`python3 tools/i18n.py --missing` lists them).
