// Records what public/sun.js + public/schedule.js compute, for the Kotlin port's GoldenTest.
// Usage: node wear/tools/gen-golden.mjs   (writes wear/core/src/test/resources/golden.json)
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

const PLACES = [
  ['Chennai', 13.0827, 80.2707, 'Asia/Kolkata'],
  ['Srirangam', 10.8622, 78.6938, 'Asia/Kolkata'],
  ['Melkote', 12.6631, 76.6469, 'Asia/Kolkata'],
  ['New Jersey', 40.5795, -74.4115, 'America/New_York'],
  ['San Jose', 37.3382, -121.8863, 'America/Los_Angeles'],
  ['London', 51.5072, -0.1276, 'Europe/London'],
  ['Singapore', 1.3521, 103.8198, 'Asia/Singapore'],
  ['Sydney', -33.8688, 151.2093, 'Australia/Sydney'],
  ['Reykjavik', 64.1466, -21.9426, 'Atlantic/Reykjavik'],
  ['Tromso', 69.6492, 18.9553, 'Europe/Oslo'], // polar night / midnight sun
];
// Every 9th day of 2026–2027, plus DST switch days.
const DATES = [];
for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2028, 0, 1); t += 9 * 864e5) DATES.push(new Date(t).toISOString().slice(0, 10));
DATES.push('2026-03-08', '2026-03-29', '2026-11-01', '2026-10-25', '2026-04-05', '2026-10-04');

if (process.argv[2] === '--child') {
  globalThis.self = globalThis;
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  require(path.join(root, 'public/sun.js'));
  require(path.join(root, 'public/schedule.js'));
  const [lat, lng] = [+process.argv[3], +process.argv[4]];
  const out = [];
  for (const ymd of DATES) {
    const [y, m, d] = ymd.split('-').map(Number);
    const p = globalThis.Sandhya.dayPlan(new Date(y, m - 1, d, 12), lat, lng);
    const ms = (x) => (x ? +x : null);
    out.push({
      date: ymd, sunrise: ms(p.sun.sunrise), solarNoon: ms(p.sun.solarNoon), sunset: ms(p.sun.sunset),
      items: p.items.map((x) => ({ key: x.key, start: +x.start, end: +x.end, deadline: +x.deadline })),
    });
  }
  // A status() sample every 5 hours across one week, for the countdown logic.
  const status = [];
  for (let t = Date.UTC(2026, 11, 14); t < Date.UTC(2026, 11, 21); t += 5 * 3600e3 + 17 * 60e3) {
    const s = globalThis.Sandhya.status(new Date(t), lat, lng);
    const k = (x) => (x ? `${x.key}@${+x.start}` : null);
    status.push({ now: t, active: k(s.active), late: k(s.late), next: k(s.next) });
  }
  process.stdout.write(JSON.stringify({ days: out, status }));
} else {
  const cases = PLACES.map(([name, lat, lng, tz]) => {
    const json = execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--child', lat, lng], { env: { ...process.env, TZ: tz } });
    return { name, lat, lng, tz, ...JSON.parse(json) };
  });
  const file = path.join(root, 'wear/core/src/test/resources/golden.json');
  writeFileSync(file, JSON.stringify(cases) + '\n');
  console.log(`wrote ${cases.length} places × ${DATES.length} days to ${path.relative(root, file)}`);
}
