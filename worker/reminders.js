// Which reminders are due for a subscriber, and their notification text.
import '../public/i18n.js';
import '../public/sun.js';
import '../public/schedule.js';

export const REMIND_MIN = [30, 15, 0];
const Sandhya = globalThis.Sandhya;
const I18N = globalThis.I18N;

export function formatTime(t, sub) {
  return I18N.time(t, sub.lang, sub.hour12 !== false, sub.tz || 'UTC');
}

/** All reminder instants for a subscriber from ~1 day before `now` to ~2 days after. */
export function remindersFor(sub, now) {
  const out = [];
  for (const x of Sandhya.upcoming(new Date(now), sub.lat, sub.lng, 2)) {
    for (const m of REMIND_MIN) out.push({ at: +x.start - m * 60000, minutes: m, sandhya: x });
  }
  return out.sort((a, b) => a.at - b.at);
}

export function message(r, sub) {
  const x = r.sandhya, f = (t) => formatTime(t, sub), l = sub.lang;
  return {
    title: I18N.sandhyaName(l, x.key),
    body: r.minutes
      ? I18N.t(l, 'nInMin', { m: r.minutes, range: `${f(x.start)} – ${f(x.end)}` })
      : I18N.t(l, 'nNow', { t: f(x.end) }),
    // One tag per reminder: iOS replaces a notification with the same tag silently
    // (no sound or banner), so a shared tag could swallow the 15- and 0-minute ones.
    tag: `${x.key}-${+x.start}-${r.minutes}`,
  };
}

export function testMessage(sub) {
  return { title: I18N.brand(sub.lang), body: I18N.t(sub.lang, 'nTestBody'), tag: 'test' };
}
