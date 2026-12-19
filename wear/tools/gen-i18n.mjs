// Exports the watch's text from public/i18n.js (the single source for every language).
// Usage: node wear/tools/gen-i18n.mjs   (writes wear/app/src/main/assets/i18n.json)
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.self = globalThis;
const require = createRequire(import.meta.url);
for (const f of ['i18n.js', 'sun.js', 'schedule.js']) require(path.join(root, 'public', f));
const { I18N, Sandhya } = globalThis;

const KEYS = [
  'now', 'settings', 'next', 'nextTomorrow', 'uttamaNow', 'left', 'offerBefore', 'uttamaRange', 'late', 'today', 'prayBy',
  'sunrise', 'noon', 'sunset', 'notifications', 'pushOff', 'timeFormat', 'auto', 'h12', 'h24', 'language',
  'whereTitle', 'whereBody', 'useLoc', 'locating', 'locFail', 'noSunTitle', 'noSunBody', 'nInMin', 'nNow',
  'wExact', 'wExactNote', 'wNotifDenied', 'wDoubleNote', 'wAutoNote',
];
// The watch shows plain text: <b> is dropped, <br> becomes a line break.
const plain = (s) => s.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '');

const out = { langs: I18N.LANGS.map(({ code, label }) => ({ code, label })), text: {} };
for (const { code } of I18N.LANGS) {
  const strings = {};
  for (const k of KEYS) {
    const s = I18N.t(code, k); // {vars} are left for the watch to fill
    if (s === k && !['now', 'left'].includes(k)) throw new Error(`missing string ${k}`); // t() falls back to the key itself
    strings[k] = plain(s);
  }
  const keys = Object.keys(Sandhya.SANDHYAS);
  out.text[code] = {
    strings,
    brand: I18N.brand(code),
    names: Object.fromEntries(keys.map((k) => [k, I18N.sandhyaName(code, k)])),
    rules: Object.fromEntries(keys.map((k) => [k, plain(I18N.rule(code, k))])),
    verses: Object.fromEntries(keys.map((k) => [k, I18N.script(code, Sandhya.SANDHYAS[k].verse)])),
  };
}
const file = path.join(root, 'wear/app/src/main/assets/i18n.json');
writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
console.log(`wrote ${out.langs.length} languages × ${KEYS.length} strings to ${path.relative(root, file)}`);
