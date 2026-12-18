# Sandhyāvandanam — uttama kāla countdown

A home-screen web app for iPhone. It counts down to the next trikāla sandhyāvandanam, using sunrise, solar noon and sunset worked out for where you are.

| Sandhyā | Uttama kāla | Prāyaścitta arghya by |
|---|---|---|
| Prātaḥ | sunrise − 2 ghaṭikās → sunrise | sunrise + 6 ghaṭikās (2 h 24 m) |
| Mādhyāhnika | sunrise + 11 ghaṭikās → solar noon | sunset − 8 ghaṭikās (3 h 12 m) |
| Sāyaṃ | sunset − 2 ghaṭikās → sunset | sunset + 6 ghaṭikās (2 h 24 m) |

1 ghaṭikā = 24 minutes. The sun's position is calculated in the app, so it works offline. No weather service is needed.

## Reminders (30, 15 and 0 minutes before)

iOS web apps can't schedule notifications for later, and they are paused in the background. A web app gets background notifications only through push from a server. So the app gives you two kinds of reminder:

1. **Add reminders to Calendar** (works with no server, any time): downloads an `.ics` file for the next 60 days. Each uttama kāla is an event with alerts 30, 15 and 0 minutes before it starts. Tap **Add All**. Add a new batch when the app says the current one is running out, or when you travel. The app checks whether you have moved more than 50 km.
2. **Notify while the app is open**: works only from the Home Screen app, and only while it is running.

## Install on iPhone

1. Host these files over HTTPS (GitHub Pages, Netlify or Cloudflare Pages; plain static files with no build step).
2. Open the URL in Safari, tap Share, then **Add to Home Screen**.
3. Open the app and allow location access.
