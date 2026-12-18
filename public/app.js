(() => {
  const $ = (id) => document.getElementById(id);
  const LOC_KEY = 'sandhya.loc', CAL_KEY = 'sandhya.cal', FMT_KEY = 'sandhya.hourfmt';
  const REMIND_MIN = [30, 15, 0];
  const CAL_DAYS = 60;

  const pad = (n) => String(n).padStart(2, '0');
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  let loc = load(LOC_KEY);

  // ---------- time format: Auto follows the device's region settings ----------
  const fmtPref = () => load(FMT_KEY) || 'auto';
  function hour12() {
    const p = fmtPref();
    if (p === '12') return true;
    if (p === '24') return false;
    return new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12 !== false;
  }
  function fmt(d) {
    const h12 = hour12();
    return d.toLocaleTimeString([], h12
      ? { hour: 'numeric', minute: '2-digit', hour12: true }
      : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  }
  const fmtDay = (d) => d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });

  function renderFmt() {
    for (const b of $('fmt').querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === fmtPref());
  }
  $('fmt').onclick = (e) => {
    const v = e.target.dataset && e.target.dataset.v;
    if (!v) return;
    save(FMT_KEY, v); renderFmt(); lastRowsKey = ''; render(); syncPush();
  };

  // ---------- location ----------
  function locLabel(l) {
    const ns = l.lat >= 0 ? 'N' : 'S', ew = l.lng >= 0 ? 'E' : 'W';
    return `${Math.abs(l.lat).toFixed(2)}° ${ns} · ${Math.abs(l.lng).toFixed(2)}° ${ew}`;
  }

  const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.3 3.7a1.1 1.1 0 0 0-1.2-.24L4.2 9.8a1.1 1.1 0 0 0 .14 2.08l6.5 1.25 1.25 6.5a1.1 1.1 0 0 0 2.08.14l6.34-14.9a1.1 1.1 0 0 0-.21-1.17z"/></svg>';
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const placeFor = (l) => `${l.lat.toFixed(2)},${l.lng.toFixed(2)}`;

  function renderLoc(text) {
    const el = $('loc');
    el.innerHTML = ARROW + `<span>${esc(text || (loc.place && loc.placeKey === placeFor(loc) ? loc.place : locLabel(loc)))}</span>`;
    el.title = locLabel(loc) + ' · tap to update';
  }

  // City name for the coordinates used in the calculations (looked up once per location).
  async function lookupPlace() {
    if (!loc || (loc.place && loc.placeKey === placeFor(loc))) return;
    const { lat, lng } = loc;
    const sources = [
      async () => {
        const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`);
        const j = await r.json();
        return j.city || j.locality || j.principalSubdivision;
      },
      async () => {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=en&lat=${lat}&lon=${lng}`);
        const a = (await r.json()).address || {};
        return a.city || a.town || a.village || a.hamlet || a.suburb || a.county || a.state;
      },
    ];
    for (const src of sources) {
      try {
        const name = await src();
        if (name && loc.lat === lat && loc.lng === lng) {
          loc.place = String(name).slice(0, 60); loc.placeKey = placeFor(loc);
          save(LOC_KEY, loc); renderLoc();
          return;
        }
      } catch { /* try the next source */ }
    }
  }

  let lastLocate = 0;
  function locate(quiet) {
    lastLocate = Date.now();
    if (!navigator.geolocation) { $('locErr').textContent = 'Location is not available in this browser.'; return; }
    if (!loc) $('loc').textContent = 'Locating…'; else if (quiet !== true) renderLoc('Locating…');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        loc = { lat: p.coords.latitude, lng: p.coords.longitude, ts: Date.now() };
        save(LOC_KEY, loc);
        start();
        syncPush();
      },
      (err) => {
        $('locErr').textContent = err.code === 1
          ? 'Location permission was denied. Allow it in Settings → Privacy & Security → Location Services → Safari Websites.'
          : 'Could not get your location. Try again.';
        if (loc) renderLoc(); else showNeedLoc();
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 2 * 60 * 1000 }
    );
  }

  function showNeedLoc() { $('needLoc').hidden = false; $('app').hidden = true; $('loc').textContent = ''; }

  // ---------- countdown ----------
  function countdown(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    const sep = '<span class="sep">:</span>';
    return h > 0 ? `${h}${sep}${pad(m)}${sep}${pad(sec)}` : `${pad(m)}${sep}${pad(sec)}`;
  }

  let lastRowsKey = '';
  function render() {
    if (!loc) return;
    const now = new Date();
    const st = Sandhya.status(now, loc.lat, loc.lng);
    const hero = st.active || st.next;
    if (!hero) {
      $('title').textContent = 'No sunrise today';
      $('count').textContent = '';
      $('window').textContent = 'The sun does not rise or set at this latitude today.';
      return;
    }
    document.body.dataset.phase = hero.key;

    if (st.active) {
      $('eyebrow').textContent = 'Uttama kāla · now';
      $('count').innerHTML = countdown(hero.end - now) + '<small> left</small>';
      $('window').innerHTML = `Offer arghya before <b>${fmt(hero.end)}</b>`;
    } else {
      const sameDay = hero.start.toDateString() === now.toDateString();
      $('eyebrow').textContent = sameDay ? 'Next' : 'Next · tomorrow';
      $('count').innerHTML = countdown(hero.start - now);
      $('window').innerHTML = `Uttama kāla <b>${fmt(hero.start)} – ${fmt(hero.end)}</b>`;
    }
    $('title').textContent = hero.name;

    // Kālātīta: uttama kāla missed but prāyaścitta arghya still possible.
    if (st.late && !st.active) {
      $('late').hidden = false;
      $('late').innerHTML = `<b>${st.late.name}</b> is kālātīta. Offer prāyaścitta arghya before <b>${fmt(st.late.deadline)}</b> (${countdown(st.late.deadline - now).replace(/<[^>]+>/g, '')} left).`;
    } else $('late').hidden = true;

    // Day card: the day of the sandhyā in focus.
    const focus = st.active || st.late || st.next;
    const plan = Sandhya.dayPlan(focus.start, loc.lat, loc.lng);
    const rowsKey = plan.items.map((x) => `${+x.start}${x.start <= now}${x.deadline <= now}${st.active && st.active.key === x.key}`).join();
    if (rowsKey !== lastRowsKey) {
      lastRowsKey = rowsKey;
      const isToday = focus.start.toDateString() === now.toDateString();
      $('dayLabel').textContent = isToday ? `Today · ${fmtDay(focus.start)}` : fmtDay(focus.start);
      $('rows').innerHTML = plan.items.map((x) => {
        const cls = st.active && +st.active.start === +x.start ? 'now' : x.deadline <= now ? 'done' : '';
        return `<div class="row ${cls}">
          <div class="nm">${x.name}</div><div class="tm">${fmt(x.start)} – ${fmt(x.end)}</div>
          <div class="sub">Prāyaścitta arghya by ${fmt(x.deadline)}</div></div>`;
      }).join('');
      $('rise').textContent = fmt(plan.sun.sunrise);
      $('noon').textContent = fmt(plan.sun.solarNoon);
      $('set').textContent = fmt(plan.sun.sunset);
      $('verse').textContent = hero.verse;
      $('rule').textContent = hero.rule;
      renderCalStatus();
    }
  }

  // ---------- push notifications (sent by the server, arrive even when the app is closed) ----------
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const b64uToBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
  const sameKey = (a, b) => a && b && a.byteLength === b.byteLength && new Uint8Array(a).every((x, i) => x === b[i]);

  async function api(path, body) {
    const res = await fetch('api/' + path, body
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' });
    if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) throw new Error('server ' + res.status);
    return res.json();
  }

  async function currentSub() {
    if (!pushSupported()) return null;
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  }

  async function syncPush(sub) {
    try {
      sub = sub || (Notification.permission === 'granted' && await currentSub());
      if (!sub || !loc) return;
      await api('subscribe', {
        subscription: sub.toJSON(), lat: loc.lat, lng: loc.lng,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone, hour12: hour12(),
      });
    } catch (e) { /* offline; will sync next time */ }
  }

  async function enablePush() {
    $('push').disabled = true;
    try {
      if ((await Notification.requestPermission()) !== 'granted') return;
      const { publicKey } = await api('vapid-public-key');
      const key = b64uToBytes(publicKey);
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (sub && !sameKey(sub.options.applicationServerKey, key)) { await sub.unsubscribe(); sub = null; }
      sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await syncPush(sub);
    } catch (e) {
      $('pushStatus').textContent = /server/.test(e.message)
        ? 'The notification server isn’t reachable. The app must be deployed with its Cloudflare worker (see README).'
        : 'Could not turn on notifications: ' + e.message;
      $('push').disabled = false;
      return;
    }
    $('push').disabled = false;
    renderPushStatus();
  }

  async function disablePush() {
    const sub = await currentSub();
    if (sub) {
      try { await api('unsubscribe', { endpoint: sub.endpoint }); } catch {}
      await sub.unsubscribe();
    }
    renderPushStatus();
  }

  async function testPush() {
    $('test').disabled = true; $('test').textContent = 'Sending…';
    try {
      const sub = await currentSub();
      const r = await api('test', { endpoint: sub.endpoint });
      $('test').textContent = r.ok ? 'Sent — check your notifications' : `Failed (${r.status || r.error})`;
    } catch (e) { $('test').textContent = 'Failed: ' + e.message; }
    setTimeout(() => { $('test').disabled = false; $('test').textContent = 'Send a test notification'; }, 4000);
  }

  async function renderPushStatus() {
    const btn = $('push'), el = $('pushStatus');
    $('test').hidden = true;
    if (!pushSupported()) {
      btn.disabled = true;
      el.innerHTML = isStandalone()
        ? 'This device doesn’t support web notifications (iOS 16.4 or later is needed).'
        : 'On iPhone, add this page to your Home Screen first: tap <b>Share → Add to Home Screen</b>, then open it from there.';
      return;
    }
    if (Notification.permission === 'denied') {
      btn.disabled = true;
      el.textContent = 'Notifications are turned off for this app. Turn them on in Settings → Notifications → Sandhyā.';
      return;
    }
    const sub = Notification.permission === 'granted' && await currentSub();
    btn.disabled = false;
    if (sub) {
      btn.textContent = 'Turn off notifications';
      btn.onclick = disablePush;
      btn.classList.add('ghost');
      $('test').hidden = false;
      el.textContent = 'On. You’ll be notified 30, 15 and 0 minutes before each uttama kāla, even when the app is closed.';
    } else {
      btn.textContent = 'Turn on notifications';
      btn.onclick = enablePush;
      btn.classList.remove('ghost');
      el.textContent = 'Reminders 30, 15 and 0 minutes before each uttama kāla, even when the app is closed.';
    }
  }

  // ---------- calendar (.ics) backup ----------
  const icsDate = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const icsEsc = (s) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  function fold(line) {
    // RFC 5545: lines ≤ 75 octets, continuation lines start with a space.
    const enc = new TextEncoder(); const out = []; let cur = '';
    for (const ch of line) {
      if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ''; }
      cur += ch;
    }
    out.push(cur);
    return out.join('\r\n ');
  }

  function buildICS() {
    const now = new Date();
    const stamp = icsDate(now);
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sandhyavandanam//Uttama Kala//EN',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Sandhyāvandanam',
    ];
    let last = now;
    for (let i = 0; i < CAL_DAYS; i++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12);
      for (const x of Sandhya.dayPlan(day, loc.lat, loc.lng).items) {
        if (x.end <= now) continue;
        last = x.end;
        const ymd = `${day.getFullYear()}${pad(day.getMonth() + 1)}${pad(day.getDate())}`;
        lines.push(
          'BEGIN:VEVENT',
          `UID:${x.key}-${ymd}@sandhyavandanam`,
          `DTSTAMP:${stamp}`,
          `DTSTART:${icsDate(x.start)}`,
          `DTEND:${icsDate(x.end)}`,
          `SUMMARY:${icsEsc(x.name)}`,
          `DESCRIPTION:${icsEsc(`Uttama kāla ${fmt(x.start)} – ${fmt(x.end)}.\nPrāyaścitta arghya by ${fmt(x.deadline)}.\n${x.rule}`)}`,
          'TRANSP:TRANSPARENT',
        );
        for (const m of REMIND_MIN) {
          lines.push('BEGIN:VALARM', 'ACTION:DISPLAY',
            `DESCRIPTION:${icsEsc(m ? `${x.name} in ${m} minutes` : `${x.name} — uttama kāla begins`)}`,
            `TRIGGER;RELATED=START:${m ? `-PT${m}M` : 'PT0S'}`, 'END:VALARM');
        }
        lines.push('END:VEVENT');
      }
    }
    lines.push('END:VCALENDAR');
    return { text: lines.map(fold).join('\r\n') + '\r\n', until: last };
  }

  function exportCalendar() {
    const { text, until } = buildICS();
    const name = 'sandhyavandanam.ics';
    const url = URL.createObjectURL(new File([text], name, { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    save(CAL_KEY, { ts: Date.now(), until: +until, lat: loc.lat, lng: loc.lng });
    renderCalStatus();
  }

  function distKm(a, b) {
    const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }

  function renderCalStatus() {
    const c = load(CAL_KEY), el = $('calStatus');
    if (!c) { el.textContent = 'An offline backup: 60 days of Calendar events with the same alerts.'; return; }
    const daysLeft = (c.until - Date.now()) / 864e5;
    const until = new Date(c.until).toLocaleDateString([], { month: 'short', day: 'numeric' });
    if (loc && distKm(c, loc) > 50) el.innerHTML = '<b>You have moved since adding Calendar events — add them again for this location.</b>';
    else if (daysLeft < 7) el.innerHTML = `<b>Calendar events run out ${daysLeft <= 0 ? 'now' : 'on ' + until} — add the next batch.</b>`;
    else el.textContent = `Calendar events added through ${until}.`;
  }

  // ---------- boot ----------
  let tick;
  function start() {
    $('needLoc').hidden = true; $('app').hidden = false;
    renderLoc();
    lookupPlace();
    lastRowsKey = '';
    render();
    clearInterval(tick);
    tick = setInterval(render, 1000);
  }

  $('askLoc').onclick = locate;
  $('loc').onclick = locate;
  $('cal').onclick = exportCalendar;
  $('test').onclick = testPush;
  // Re-locate whenever the app comes to the foreground (iOS often resumes it
  // rather than reloading it), at most once a minute.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !loc) return;
    lastRowsKey = ''; render();
    if (Date.now() - lastLocate > 60e3) locate(true);
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  renderFmt();
  renderPushStatus();
  if (loc) {
    start();
    locate(true); // fresh fix on every open; the saved one shows meanwhile
  } else showNeedLoc();
})();
