import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const ece = createRequire(import.meta.url)('http_ece');
import { encryptPayload, generateVapidKeys, sendPush, b64u } from '../worker/push.js';
import { remindersFor, message, ttlFor } from '../worker/reminders.js';

function browserSubscription() {
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const auth = crypto.randomBytes(16);
  return { ecdh, auth, keys: { p256dh: b64u.encode(ecdh.getPublicKey()), auth: b64u.encode(auth) } };
}

test('payload decrypts with the reference RFC 8291 implementation', async () => {
  const sub = browserSubscription();
  const text = JSON.stringify({ title: 'Prātaḥ Sandhyā', body: 'Uttama kāla begins in 30 minutes' });
  const body = await encryptPayload(text, sub.keys);
  const out = ece.decrypt(Buffer.from(body), { version: 'aes128gcm', privateKey: sub.ecdh, authSecret: sub.auth });
  assert.equal(out.toString('utf8'), text);
});

test('VAPID header is a valid ES256 JWT for the push service origin', async () => {
  const vapid = await generateVapidKeys();
  const sub = browserSubscription();
  let seen;
  globalThis.fetch = async (url, init) => { seen = { url, init }; return new Response('', { status: 201 }); };
  const r = await sendPush({ endpoint: 'https://web.push.apple.com/QGuQ', keys: sub.keys }, '{}', vapid, 'https://example.com');
  assert.equal(r.ok, true);
  const m = seen.init.headers.Authorization.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/);
  assert.ok(m);
  assert.equal(m[4], vapid.publicKey);
  const claims = JSON.parse(Buffer.from(b64u.decode(m[2])).toString());
  assert.equal(claims.aud, 'https://web.push.apple.com');
  assert.equal(claims.sub, 'https://example.com');
  const pub = await crypto.webcrypto.subtle.importKey('raw', b64u.decode(vapid.publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const ok = await crypto.webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, b64u.decode(m[3]), new TextEncoder().encode(`${m[1]}.${m[2]}`));
  assert.ok(ok);
  assert.equal(seen.init.headers['Content-Encoding'], 'aes128gcm');
});

test('reminders fall 30/15/0 min before each uttama kāla, in the subscriber’s time zone', () => {
  const sub = { lat: 29.97, lng: -95.69, tz: 'America/Chicago', hour12: true };
  const now = Date.parse('2026-12-18T05:00:00-06:00');
  const next3 = remindersFor(sub, now).filter((r) => r.at > now).slice(0, 3);
  assert.deepEqual(next3.map((r) => r.minutes), [30, 15, 0]);
  assert.equal(next3[0].sandhya.key, 'pratah');
  const msg = message(next3[0], sub);
  assert.equal(msg.title, 'Prātaḥ Sandhyā');
  assert.match(msg.body, /begins in 30 minutes · 6:26\sAM – 7:14\sAM/);
  assert.match(message(next3[0], { ...sub, hour12: false }).body, /06:26 – 07:14/);
});

test('notifications are written in the subscriber’s language', () => {
  const now = Date.parse('2026-12-18T05:00:00-06:00');
  const base = { lat: 29.97, lng: -95.69, tz: 'America/Chicago', hour12: false };
  const r = remindersFor(base, now).find((x) => x.at > now);
  assert.equal(message(r, { ...base, lang: 'ta' }).title, 'ப்ராத꞉ ஸந்த்⁴யா');
  assert.match(message(r, { ...base, lang: 'ta' }).body, /^உத்தம காலம் 30 நிமிடங்களில் தொடங்கும் · 06:26 – 07:14$/);
  assert.equal(message(r, { ...base, lang: 'sa' }).title, 'प्रातः सन्ध्या');
  assert.match(message(r, { ...base, lang: 'te' }).body, /ఉత్తమ కాలం 30 నిమిషాల్లో/);
  assert.equal(message(r, { ...base, lang: 'xx' }).title, 'Prātaḥ Sandhyā'); // unknown → English
});

test('each reminder gets its own notification tag', () => {
  const sub = { lat: 29.97, lng: -95.69, tz: 'America/Chicago', lang: 'en' };
  const rs = remindersFor(sub, Date.parse('2026-12-18T12:00:00Z'));
  const tags = rs.map((r) => message(r, sub).tag);
  assert.equal(new Set(tags).size, tags.length);
});

test('reminders expire before the next one is due', () => {
  const sub = { lat: 29.97, lng: -95.69, tz: 'America/Chicago', lang: 'en' };
  const rs = remindersFor(sub, Date.parse('2026-12-18T12:00:00Z')).slice(0, 3);
  const [r30, r15, r0] = rs;
  assert.deepEqual(rs.map((r) => r.minutes), [30, 15, 0]);
  assert.ok(r30.at + ttlFor(r30) * 1000 < r15.at, '30-min reminder must expire before the 15-min one');
  assert.ok(r15.at + ttlFor(r15) * 1000 < r0.at, '15-min reminder must expire before the 0-min one');
  assert.ok(r0.at + ttlFor(r0) * 1000 <= +r0.sandhya.end, '0-min reminder lasts until the window ends');
  assert.equal(message(r30, sub).group, message(r0, sub).group);
});
