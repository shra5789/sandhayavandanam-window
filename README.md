# Sandhyāvandanam — uttama kāla countdown

A home-screen web app for iPhone. It counts down to the next trikāla sandhyāvandanam and sends **push notifications 30, 15 and 0 minutes before each uttama kāla**, even when the app is closed.

| Sandhyā | Uttama kāla | Prāyaścitta arghya by |
|---|---|---|
| Prātaḥ | sunrise − 2 ghaṭikās → sunrise | sunrise + 6 ghaṭikās (2 h 24 m) |
| Mādhyāhnika | sunrise + 11 ghaṭikās → solar noon | sunset − 8 ghaṭikās (3 h 12 m) |
| Sāyaṃ | sunset − 2 ghaṭikās → sunset | sunset + 6 ghaṭikās (2 h 24 m) |

1 ghaṭikā = 24 minutes. Sunrise, solar noon and sunset are calculated from your location, so no weather service is needed.

## Languages

English (IAST), संस्कृतम्, தமிழ், తెలుగు, ಕನ್ನಡ and മലയാളം, chosen under *Language* in the app. The choice applies to the screen, the notifications and the Calendar events. All text lives in `public/i18n.js`. Sanskrit terms are written once in IAST and transliterated into each script. Tamil uses Grantha letters and superscript numbers (ஸந்த்⁴யா), Telugu and Kannada write a nasal before a consonant as an anusvara (సంధ్యా), Malayalam keeps the conjunct and writes a final m as anusvara (സന്ധ്യാവന്ദനം), and Sanskrit keeps the full conjunct (सन्ध्या).

## How the notifications work

iOS (16.4 and later) delivers web-app notifications only through push from a server, so the app comes with a small [Cloudflare Worker](https://developers.cloudflare.com/workers/), free tier:

- `public/` holds the app: countdown, settings and the service worker that shows the notifications.
- `worker/` holds the server. It serves the app and the push API. A single Durable Object stores your subscription (location, time zone and 12/24-hour choice) and sets an alarm for the exact moment of the next reminder, then sends it with Web Push (VAPID plus aes128gcm encryption, using WebCrypto).
- The VAPID keys are generated automatically the first time the server runs and stored in the Durable Object, so there are no secrets to manage.

The app sends your location to the server again each time you open it, so the reminders follow you when you travel.

The city name in the top corner comes from looking up those same coordinates with BigDataCloud's free reverse-geocoding service, or OpenStreetMap Nominatim if that fails. It shows the city or town whose limits the point is inside (from OpenStreetMap's boundaries); in unincorporated US areas it shows the postal city of the ZIP code (from Zippopotam.us), e.g. "Cypress" rather than a census division. It's looked up only when your location changes, and the coordinates are shown instead if the lookup fails.

## Deploy (one time)

**From a computer:**

```bash
npm install
```

```bash
npx wrangler login
```

```bash
npm run deploy
```

**Or from GitHub only (works from a phone):**

1. Create a free Cloudflare account. Then go to *My Profile → API Tokens → Create Token → "Edit Cloudflare Workers"* template.
2. In this repo, go to *Settings → Secrets and variables → Actions* and add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The account ID is shown on the Workers overview page.
3. Merge to `main`, or run the **Deploy to Cloudflare** workflow by hand. The app goes live at `https://sandhyavandanam.<your-subdomain>.workers.dev`.

## Install on iPhone

Opening the link in Safari shows a short step-by-step guide (with pictures for both the newer ••• menu and the older Share button). It never appears once the app is opened from the Home Screen.

1. Open the workers.dev URL in **Safari**. Tap **Share**, then **Add to Home Screen**.
2. Open **Sandhyā** from the Home Screen and allow location access.
3. Tap **Turn on notifications**, then **Allow**. Then tap **Send a test notification**.

## Develop

```bash
npm test
```

```bash
npm run dev
```

`npm test` checks the payload encryption against the reference `http_ece` implementation, the VAPID JWT, and the reminder timing.
