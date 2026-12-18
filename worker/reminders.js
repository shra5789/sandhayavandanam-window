// Which reminders are due for a subscriber, and their notification text.
import '../public/sun.js';
import '../public/schedule.js';

export const REMIND_MIN = [30, 15, 0];
const Sandhya = globalThis.Sandhya;

export function formatTime(t, sub) {
  const opts = { hour: 'numeric', minute: '2-digit', timeZone: sub.tz || 'UTC' };
  if (sub.hour12 === false) { opts.hourCycle = 'h23'; opts.hour = '2-digit'; } else opts.hour12 = true;
  return new Date(t).toLocaleTimeString('en-US', opts);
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
  const x = r.sandhya, f = (t) => formatTime(t, sub);
  return {
    title: x.name,
    body: r.minutes
      ? `Uttama kāla begins in ${r.minutes} minutes · ${f(x.start)} – ${f(x.end)}`
      : `Uttama kāla begins now · arghya before ${f(x.end)}`,
    tag: `${x.key}-${+x.start}`,
  };
}
