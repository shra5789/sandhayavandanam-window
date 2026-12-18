// Cloudflare Worker: serves the app (static assets) and the push API.
// A single Durable Object keeps subscriptions and wakes itself with an alarm at
// the exact moment of each reminder (30, 15 and 0 minutes before uttama kāla).
import { DurableObject } from 'cloudflare:workers';
import { generateVapidKeys, sendPush } from './push.js';
import { remindersFor, message } from './reminders.js';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const STALE_MS = 10 * 60 * 1000; // never send a reminder more than 10 min late
const SLACK_MS = 2000;

async function subKey(endpoint) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return 'sub:' + [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function validSub(b, env) {
  const s = b && b.subscription;
  const okUrl = (u) => u.startsWith('https://') || (env.DEV_ALLOW_LOCAL_ENDPOINTS === '1' && u.startsWith('http://127.0.0.1:'));
  return s && typeof s.endpoint === 'string' && okUrl(s.endpoint) && s.keys &&
    typeof s.keys.p256dh === 'string' && typeof s.keys.auth === 'string' &&
    Number.isFinite(b.lat) && Math.abs(b.lat) <= 90 && Number.isFinite(b.lng) && Math.abs(b.lng) <= 180;
}

export class Scheduler extends DurableObject {
  async vapid() {
    let v = await this.ctx.storage.get('vapid');
    if (!v) { v = await generateVapidKeys(); await this.ctx.storage.put('vapid', v); }
    return v;
  }

  async subject() {
    return (await this.ctx.storage.get('subject')) || 'mailto:sandhya@example.com';
  }

  async subs() {
    return [...(await this.ctx.storage.list({ prefix: 'sub:' })).entries()];
  }

  async publicKey() { return (await this.vapid()).publicKey; }

  async subscribe(body, origin) {
    const key = await subKey(body.subscription.endpoint);
    await this.ctx.storage.put(key, {
      subscription: { endpoint: body.subscription.endpoint, keys: body.subscription.keys },
      lat: body.lat, lng: body.lng,
      tz: typeof body.tz === 'string' ? body.tz.slice(0, 64) : 'UTC',
      hour12: body.hour12 !== false,
      updated: Date.now(),
    });
    if (origin) await this.ctx.storage.put('subject', origin);
    await this.schedule();
    return { ok: true, next: await this.ctx.storage.getAlarm() };
  }

  async unsubscribe(endpoint) {
    await this.ctx.storage.delete(await subKey(endpoint));
    await this.schedule();
    return { ok: true };
  }

  async test(endpoint) {
    const key = await subKey(endpoint);
    const s = await this.ctx.storage.get(key);
    if (!s) return { ok: false, error: 'not subscribed' };
    const r = await sendPush(s.subscription, JSON.stringify({
      title: 'Sandhyāvandanam', body: 'Notifications are working. You will be reminded 30, 15 and 0 minutes before each uttama kāla.', tag: 'test',
    }), await this.vapid(), await this.subject());
    if (r.gone) await this.ctx.storage.delete(key);
    return { ok: r.ok, status: r.status, error: r.text || undefined };
  }

  /** Set the alarm for the earliest upcoming reminder across all subscribers. */
  async schedule() {
    const now = Date.now();
    const cursor = Math.max((await this.ctx.storage.get('cursor')) || 0, now);
    let next = Infinity;
    for (const [, s] of await this.subs()) {
      const r = remindersFor(s, now).find((x) => x.at > cursor);
      if (r && r.at < next) next = r.at;
    }
    if (next === Infinity) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(next);
  }

  async alarm() {
    const now = Date.now();
    const from = Math.max((await this.ctx.storage.get('cursor')) || 0, now - STALE_MS);
    const until = now + SLACK_MS;
    const vapid = await this.vapid(), subject = await this.subject();
    for (const [key, s] of await this.subs()) {
      for (const r of remindersFor(s, now)) {
        if (r.at <= from || r.at > until) continue;
        try {
          const res = await sendPush(s.subscription, JSON.stringify(message(r, s)), vapid, subject);
          if (res.gone) { await this.ctx.storage.delete(key); break; }
          if (!res.ok) console.log('push failed', res.status, res.text);
        } catch (e) { console.log('push error', e && e.message); }
      }
    }
    await this.ctx.storage.put('cursor', until);
    await this.schedule();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const stub = env.SCHEDULER.get(env.SCHEDULER.idFromName('main'));

    if (url.pathname === '/api/vapid-public-key' && request.method === 'GET') {
      return json({ publicKey: await stub.publicKey() });
    }
    if (request.method !== 'POST') return json({ error: 'not found' }, 404);
    let body;
    try { body = await request.json(); } catch { return json({ error: 'bad json' }, 400); }

    if (url.pathname === '/api/subscribe') {
      if (!validSub(body, env)) return json({ error: 'invalid subscription' }, 400);
      return json(await stub.subscribe(body, url.origin));
    }
    if (url.pathname === '/api/unsubscribe' && typeof body.endpoint === 'string') {
      return json(await stub.unsubscribe(body.endpoint));
    }
    if (url.pathname === '/api/test' && typeof body.endpoint === 'string') {
      return json(await stub.test(body.endpoint));
    }
    return json({ error: 'not found' }, 404);
  },
};
