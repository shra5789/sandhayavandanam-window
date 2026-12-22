(() => {
  const $ = (id) => document.getElementById(id);
  const LOC_KEY = 'sandhya.loc', CAL_KEY = 'sandhya.cal', FMT_KEY = 'sandhya.hourfmt', LANG_KEY = 'sandhya.lang';
  const REMIND_MIN = [30, 15, 0];
  const CAL_DAYS = 60;

  const pad = (n) => String(n).padStart(2, '0');
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  let loc = load(LOC_KEY);

  // ---------- language ----------
  let lang = load(LANG_KEY);
  if (!I18N.LANGS.some((l) => l.code === lang)) lang = I18N.detect(navigator.languages);
  const t = (key, vars) => I18N.t(lang, key, vars);

  // ---------- platform ----------
  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const isAndroid = !isIOS && /Android/.test(ua);
  // Plain Chrome: the guide's mock-ups and "⋮ at the top right" only fit Chrome.
  const isChrome = isAndroid && /Chrome\//.test(ua) && !/SamsungBrowser|Firefox|EdgA|OPR|YaBrowser|UCBrowser|; wv\)/.test(ua);
  // On Android some texts point at Chrome's settings instead of the iPhone's.
  const ANDROID_KEYS = {
    pushUnsupported: 'aPushUnsupported', pushInstall: 'aPushUnsupported', pushDenied: 'aPushDenied',
    autoNote: 'aAutoNote', locDenied: 'aLocDenied', calNote: 'aCalNote',
    instTitle: 'aInstTitle', instIntro: 'aInstIntro', instSkip: 'aInstSkip', instAllSet: 'aInstAllSet',
  };
  const tp = (key, vars) => t(isAndroid && ANDROID_KEYS[key] || key, vars);
  const nameOf = (x) => I18N.sandhyaName(lang, x.key);
  const ruleOf = (x) => I18N.rule(lang, x.key);

  function applyStatic() {
    document.documentElement.lang = lang;
    document.body.dataset.lang = lang;
    document.body.classList.toggle('android', isAndroid);
    document.title = I18N.brand(lang);
    $('openSettings').setAttribute('aria-label', t('settings'));
    $('brand').textContent = I18N.brand(lang);
    for (const el of document.querySelectorAll('[data-i18n]')) el.innerHTML = tp(el.dataset.i18n);
    const langBtns = I18N.LANGS.map((l) =>
      `<button data-v="${l.code}" lang="${l.code}" class="${l.code === lang ? 'on' : ''}">${l.label}</button>`).join('');
    $('langs').innerHTML = langBtns;
    $('instLangs').innerHTML = langBtns;
    if (!$('installView').hidden) renderInstall();
  }
  $('langs').onclick = $('instLangs').onclick = (e) => {
    const v = e.target.dataset && e.target.dataset.v;
    if (!v || v === lang) return;
    lang = v; save(LANG_KEY, v);
    applyStatic(); renderPushStatus(); lastRowsKey = ''; render(); syncPush();
  };

  // ---------- time format: Auto follows the device's region settings ----------
  const fmtPref = () => load(FMT_KEY) || 'auto';
  function hour12() {
    const p = fmtPref();
    if (p === '12') return true;
    if (p === '24') return false;
    return new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12 !== false;
  }
  const fmt = (d) => I18N.time(d, lang, hour12());
  const fmtDay = (d) => I18N.date(d, lang, { weekday: 'long', month: 'short', day: 'numeric' });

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
  const placeFor = (l) => `w2:${l.lat.toFixed(2)},${l.lng.toFixed(2)}`; // w: city limits everywhere, then US postal city

  function renderLoc(text) {
    const el = $('loc');
    el.innerHTML = ARROW + `<span>${esc(text || (loc.place && loc.placeKey === placeFor(loc) ? loc.place : locLabel(loc)))}</span>`;
    el.title = locLabel(loc);
  }

  // City name for the coordinates used in the calculations (looked up once per location).
  // Administrative areas that aren't places people would name as where they are.
  const NOT_A_CITY = /electoral area|regional district|unorganized|unincorporated|\bregion$/i;
  async function lookupPlace() {
    if (!loc || (loc.place && loc.placeKey === placeFor(loc))) return;
    const { lat, lng } = loc;
    const sources = [
      async () => {
        const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`);
        const j = await r.json();
        // 1. The city/town whose limits the point is inside, from OpenStreetMap
        //    (BigDataCloud's boundaries are often off near city edges, and in some
        //    places its `city` is a region, e.g. "Metro Vancouver Regional District").
        try {
          const r2 = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=en&lat=${lat}&lon=${lng}`);
          const a = (await r2.json()).address || {};
          // Peru: a city like Lima is a province of district municipalities
          // (La Victoria, Miraflores…); people name the city, so show "Lima".
          const prov = a.country_code === 'pe' && /^Province of (.+)$/.exec(a.region || '');
          if (prov) return prov[1];
          const muni = a.city || a.town || a.village;
          if (muni && !NOT_A_CITY.test(muni)) return muni;
        } catch { /* fall through */ }
        // 2. Unincorporated US areas: the postal city of the ZIP code (e.g. "Cypress"),
        //    since BigDataCloud's `city` there is a census division such as "Northwest Harris".
        if (j.countryCode === 'US' && /^\d{5}$/.test(j.postcode || '')) {
          try {
            const z = await (await fetch(`https://api.zippopotam.us/us/${j.postcode}`)).json();
            const name = z.places && z.places[0] && z.places[0]['place name'];
            if (name) return name;
          } catch { /* fall back below */ }
        }
        // 3. BigDataCloud, skipping region names in favour of the locality.
        const city = j.city && !NOT_A_CITY.test(j.city) ? j.city : '';
        return city || j.locality || j.city || j.principalSubdivision;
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
    if (!navigator.geolocation) { $('locErr').textContent = t('locNone'); return; }
    if (!loc) $('loc').textContent = t('locating'); else if (quiet !== true) renderLoc(t('locating'));
    navigator.geolocation.getCurrentPosition(
      (p) => {
        loc = { lat: p.coords.latitude, lng: p.coords.longitude, ts: Date.now() };
        save(LOC_KEY, loc);
        start();
        syncPush();
      },
      (err) => {
        $('locErr').textContent = tp(err.code === 1 ? 'locDenied' : 'locFail');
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
      $('title').textContent = t('noSunTitle');
      $('count').textContent = '';
      $('window').textContent = t('noSunBody');
      return;
    }
    document.body.dataset.phase = hero.key;

    if (st.active) {
      // A bright, pulsing "now" badge so it's obvious the window is open.
      const kala = t('uttamaNow').split(' · ')[0];
      const html = `<span class="live"><i></i>${t('now')}</span><span class="kala">${kala}</span>`;
      // Only rewrite when it changes: replacing it every second restarts the pulse.
      if ($('eyebrow').dataset.html !== html) { $('eyebrow').innerHTML = html; $('eyebrow').dataset.html = html; }
      $('count').innerHTML = countdown(hero.end - now) + `<small>${t('left')}</small>`;
      $('window').innerHTML = t('offerBefore', { t: fmt(hero.end) });
    } else {
      const sameDay = hero.start.toDateString() === now.toDateString();
      $('eyebrow').textContent = t(sameDay ? 'next' : 'nextTomorrow'); delete $('eyebrow').dataset.html;
      $('count').innerHTML = countdown(hero.start - now);
      $('window').innerHTML = t('uttamaRange', { range: `${fmt(hero.start)} – ${fmt(hero.end)}` });
    }
    $('title').textContent = nameOf(hero);

    // Kālātīta: uttama kāla missed but prāyaścitta arghya still possible.
    if (st.late && !st.active) {
      $('late').hidden = false;
      $('late').innerHTML = t('late', { name: nameOf(st.late), t: fmt(st.late.deadline), left: countdown(st.late.deadline - now).replace(/<[^>]+>/g, '') });
    } else $('late').hidden = true;

    // Day card: the day of the sandhyā in focus.
    const focus = st.active || st.late || st.next;
    const plan = Sandhya.dayPlan(focus.start, loc.lat, loc.lng);
    const rowsKey = plan.items.map((x) => `${+x.start}${x.start <= now}${x.deadline <= now}${st.active && st.active.key === x.key}`).join();
    if (rowsKey !== lastRowsKey) {
      lastRowsKey = rowsKey;
      const isToday = focus.start.toDateString() === now.toDateString();
      $('dayLabel').textContent = isToday ? `${t('today')} · ${fmtDay(focus.start)}` : fmtDay(focus.start);
      $('rows').innerHTML = plan.items.map((x) => {
        const cls = st.active && +st.active.start === +x.start ? 'now' : x.deadline <= now ? 'done' : '';
        return `<div class="row ${cls}">
          <div class="nm">${nameOf(x)}${cls === 'now' ? ` <span class="pill">${t('now')}</span>` : ''}</div><div class="tm">${fmt(x.start)} – ${fmt(x.end)}</div>
          <div class="sub">${t('prayBy', { t: fmt(x.deadline) })}</div></div>`;
      }).join('');
      $('rise').textContent = fmt(plan.sun.sunrise);
      $('noon').textContent = fmt(plan.sun.solarNoon);
      $('set').textContent = fmt(plan.sun.sunset);
      $('verse').textContent = I18N.script(lang, hero.verse);
      $('rule').textContent = ruleOf(hero);
      renderCalStatus();
    }
  }

  // ---------- push notifications (sent by the server, arrive even when the app is closed) ----------
  const isIPad = isIOS && !/iPhone|iPod/.test(ua);
  const isSafari = isIOS && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
  // Safari 26 moved Share behind the ••• button and added "Open as Web App".
  const safariVer = +((ua.match(/Version\/(\d+)/) || [])[1] || 0);
  const newSafari = safariVer >= 26;
  // Safari 27 moved the page menu to a ≡ button inside the address bar.
  const safari27 = safariVer >= 27;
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
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone, hour12: hour12(), lang,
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
      $('pushStatus').textContent = /server/.test(e.message) ? t('serverDown') : `${t('pushError')} (${e.message})`;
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
    $('test').disabled = true; $('test').textContent = t('sending');
    try {
      const sub = await currentSub();
      const r = await api('test', { endpoint: sub.endpoint });
      $('test').textContent = r.ok ? t('sent') : `${t('failed')} (${r.status || r.error})`;
    } catch (e) { $('test').textContent = `${t('failed')} (${e.message})`; }
    setTimeout(() => { $('test').disabled = false; $('test').textContent = t('test'); }, 4000);
  }

  // What the server has for this phone: the next reminder it will send, and the
  // last one it sent, so a missed notification can be traced to server or phone.
  async function renderPushLog(sub) {
    const el = $('pushLog');
    try {
      const st = await api('status', { endpoint: sub.endpoint });
      if (!st.subscribed) { el.hidden = true; syncPush(sub); return; }
      const when = (ms) => {
        const d = new Date(ms);
        return d.toDateString() === new Date().toDateString() ? fmt(d) : `${I18N.date(d, lang, { weekday: 'short' })} ${fmt(d)}`;
      };
      const lines = [];
      if (st.next) lines.push(esc(t('nextRem', { t: when(st.next) })));
      const last = (st.log || []).find((e) => e.kind !== 'test');
      if (last) lines.push(esc(last.ok ? t('lastRem', { t: when(last.at) }) : t('lastRemFail', { t: when(last.at), s: last.status || '—' })));
      el.innerHTML = lines.join('<br>');
      el.hidden = !lines.length;
    } catch { el.hidden = true; }
  }

  async function renderPushStatus() {
    const btn = $('push'), el = $('pushStatus');
    $('pushLog').hidden = true;
    $('test').hidden = true;
    btn.textContent = t('turnOn'); btn.classList.remove('ghost');
    renderInstallEntry();
    if (!pushSupported()) {
      btn.disabled = true;
      el.innerHTML = tp(isStandalone() ? 'pushUnsupported' : 'pushInstall');
      return;
    }
    if (Notification.permission === 'denied') {
      btn.disabled = true;
      el.textContent = tp('pushDenied');
      return;
    }
    const sub = Notification.permission === 'granted' && await currentSub();
    btn.disabled = false;
    if (sub) {
      btn.textContent = t('turnOff');
      btn.onclick = disablePush;
      btn.classList.add('ghost');
      $('test').hidden = false;
      el.textContent = t('pushOn');
      renderPushLog(sub);
    } else {
      btn.textContent = t('turnOn');
      btn.onclick = enablePush;
      btn.classList.remove('ghost');
      el.textContent = t('pushOff');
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
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${I18N.brand(lang)}`,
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
          `SUMMARY:${icsEsc(nameOf(x))}`,
          `DESCRIPTION:${icsEsc(t('icsDesc', { range: `${fmt(x.start)} – ${fmt(x.end)}`, t: fmt(x.deadline), rule: ruleOf(x) }))}`,
          'TRANSP:TRANSPARENT',
        );
        for (const m of REMIND_MIN) {
          lines.push('BEGIN:VALARM', 'ACTION:DISPLAY',
            `DESCRIPTION:${icsEsc(m ? t('icsIn', { name: nameOf(x), m }) : t('icsNow', { name: nameOf(x) }))}`,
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
    if (!c) { el.textContent = tp('calNote'); return; }
    const daysLeft = (c.until - Date.now()) / 864e5;
    const until = I18N.date(new Date(c.until), lang, { month: 'short', day: 'numeric' });
    if (loc && distKm(c, loc) > 50) el.innerHTML = `<b>${t('calMoved')}</b>`;
    else if (daysLeft < 7) el.innerHTML = `<b>${daysLeft <= 0 ? t('calRunsOutNow') : t('calRunsOut', { d: until })}</b>`;
    else el.textContent = t('calAdded', { d: until });
  }

  // ---------- settings page ----------
  function showSettings(open, fromHistory) {
    const home = $('home'), view = $('settingsView');
    if (open === !view.hidden) return;
    home.hidden = open; view.hidden = !open;
    home.classList.toggle('view-back', !open);
    window.scrollTo(0, 0);
    if (!fromHistory) {
      if (open) history.pushState({ settings: true }, '', '#settings');
      else if (history.state && history.state.settings) history.back();
    }
  }
  $('openSettings').onclick = () => showSettings(true);
  $('closeSettings').onclick = () => showSettings(false);
  window.addEventListener('popstate', () => showSettings(location.hash === '#settings', true));
  if (location.hash === '#settings') history.replaceState(null, '', location.pathname);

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


  // ---------- install guide: iPhone (Safari) and Android (Chrome) each get their own steps ----------
  const INST_KEY = 'sandhya.installSkip';
  const ICON = 'icons/apple-touch-icon.png';
  const SHARE_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4M7 10H5v11h14V10h-2"/></svg>';
  const PLUS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  const host = location.host.split('.')[0] || 'sandhya';
  let instStep = 0, instDone = false;
  const iosMocks = [
    () => safari27
      ? `<div class="page"></div>
         <div class="m-menu left"><div class="hl">Share ${SHARE_SVG}</div><div>Copy</div><div>Add Bookmark</div></div>
         <div class="m-bar"><div class="m-round">‹</div><div class="m-pill dark"><span class="m-icon hl">≡</span><span class="m-host">${host}…</span><span>↻</span></div><div class="m-round">⧉</div></div>`
      : newSafari
      ? `<div class="page"></div>
         <div class="m-menu"><div>Copy</div><div class="hl">Share ${SHARE_SVG}</div><div>Add Bookmark</div></div>
         <div class="m-bar"><div class="m-round">‹</div><div class="m-pill">🔒 ${host}…</div><div class="m-round hl">•••</div></div>`
      : `<div class="page"></div><div class="m-addr">🔒 ${host}…</div>
         <div class="m-tools"><span>‹</span><span>›</span><span class="hl">${SHARE_SVG}</span><span>□</span><span>⧉</span></div>`,
    () => `<div class="page"></div><div class="m-sheet"><div class="grab"></div>
         <div class="m-row">Copy</div><div class="m-row">Add to Reading List</div><div class="m-row">Add Bookmark</div>
         <div class="m-row hl"><b>Add to Home Screen</b>${PLUS_SVG}</div></div>`,
    () => `<div class="m-nav"><span class="c">Cancel</span><span>Add to Home Screen</span><span class="a hl">Add</span></div>
         <div class="m-app"><img src="${ICON}" alt=""><div>Sandhyā<small>${location.host}</small></div></div>
         ${newSafari ? '<div class="m-toggle hl">Open as Web App<span class="m-switch"></span></div>' : ''}`,
    () => `<div class="m-home">${Array.from({ length: 6 }, () => '<div><i></i>&nbsp;</div>').join('')}
         <div><img class="hl" src="${ICON}" alt="">Sandhyā</div><div><i></i>&nbsp;</div></div>`,
  ];
  // Android: Chrome's ⋮ menu at the top right, its install dialog, then the home screen.
  const AICON = 'icons/icon-192.png';
  const androidMocks = [
    () => `<div class="page"></div>
         <div class="a-top"><div class="a-addr">${host}…</div><span class="a-ic">⧉</span><span class="a-ic hl">⋮</span></div>`,
    () => `<div class="page"></div>
         <div class="a-top"><div class="a-addr">${host}…</div><span class="a-ic">⧉</span><span class="a-ic">⋮</span></div>
         <div class="a-menu"><div>New tab</div><div>History</div><div class="hl"><b>Add to home screen</b></div><div>Settings</div></div>`,
    () => `<div class="page"></div><div class="a-scrim"></div>
         <div class="a-dialog"><div class="a-dt">Install app</div>
         <div class="a-app"><img src="${AICON}" alt=""><div>Sandhyā<small>${location.host}</small></div></div>
         <div class="a-btns"><span>Cancel</span><span class="a-primary hl">Install</span></div></div>`,
    () => `<div class="m-home a-home">${Array.from({ length: 6 }, () => '<div><i></i>&nbsp;</div>').join('')}
         <div><img class="hl" src="${AICON}" alt="">Sandhyā</div><div><i></i>&nbsp;</div></div>`,
  ];
  // iPad: Safari's toolbar is at the top, with Share at the right, and the share
  // sheet opens as a popover under it rather than from the bottom.
  // iPhone in landscape uses the same top toolbar (without the sidebar button).
  const ipadBar = (hlShare) => `<div class="i-top">${isIPad ? '<span>⊞</span>' : ''}<span>‹</span><span>›</span>
         <div class="i-addr">🔒 ${host}…${newSafari ? '<span class="i-more">•••</span>' : ''}</div>
         <span class="${hlShare ? 'hl' : ''}">${SHARE_SVG}</span><span>＋</span><span>⧉</span></div>`;
  const ipadMocks = [
    () => `<div class="page"></div>${ipadBar(true)}`,
    () => `<div class="page"></div>${ipadBar(false)}
         <div class="i-pop"><div>Copy</div><div>Add Bookmark</div>
         <div class="hl"><b>Add to Home Screen</b>${PLUS_SVG}</div></div>`,
    iosMocks[2],
    iosMocks[3],
  ];
  // Safari's toolbar moves with orientation: on iPhone it's at the bottom in
  // portrait and at the top (Share at the right) in landscape, like on iPad.
  const landscapeQ = matchMedia('(orientation: landscape)');
  const topBar = () => isIPad || (!isAndroid && landscapeQ.matches);
  const getMocks = () => isAndroid ? androidMocks : topBar() ? ipadMocks : iosMocks;
  const texts = () => isAndroid
    ? [isChrome ? 'aInstS1' : 'aInstS1Other', isChrome ? 'aInstS2' : 'aInstS2Other', 'aInstS3', 'aInstS4']
    : [topBar() ? (newSafari ? 'instS1IPadNew' : 'instS1IPad') : safari27 ? 'instS1Ios27' : newSafari ? 'instS1New' : 'instS1Old',
      'instS2', newSafari ? 'instS3New' : 'instS3Old', 'instS4'];

  function renderInstall() {
    const mocks = getMocks(), n = mocks.length;
    const ptr = $('instPointer');
    $('instList').innerHTML = texts().map((k, i) => `<li data-i="${i}" class="${!instDone && i === instStep ? 'on' : ''}"><span>${t(k)}</span></li>`).join('');
    if (instDone) {
      $('instCard').innerHTML = `<div class="inst-done"><div class="tick">✓</div><p>${tp('instAllSet')}</p></div>
        <div class="inst-nav" style="grid-template-columns:1fr"><button class="btn ghost" id="instAgain">${t('instBack')}</button></div>`;
      $('instAgain').onclick = () => { instDone = false; restoreCard(); renderInstall(); };
      ptr.toggleAttribute('hidden', true);
      return;
    }
    $('instStep').textContent = t('instStep', { n: instStep + 1, total: n });
    $('instMock').innerHTML = mocks[instStep]();
    $('instDots').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i === instStep ? 'on' : ''}"></i>`).join('');
    $('instBack').textContent = t('instBack');
    $('instBack').style.visibility = instStep ? '' : 'hidden';
    $('instNext').textContent = t(instStep === n - 1 ? 'instDone' : 'instNext');
    if (isAndroid) {
      // Chrome's ⋮ sits above the page at the top right: point up at it.
      ptr.toggleAttribute('hidden', !(instStep === 0 && isChrome));
      ptr.setAttribute('class', 'top');
      $('instNow').hidden = !bip;
      return;
    }
    // On iPhone Safari the button is in the bottom bar: point at it. On iPad (up to
    // Safari 18) Share is in the top toolbar, so point up at it; newer iPad layouts vary.
    ptr.toggleAttribute('hidden', !(instStep === 0 && isSafari && (!topBar() || !newSafari)));
    ptr.setAttribute('class', topBar() ? (isIPad ? 'ipad' : 'land') : safari27 ? 'menu27' : newSafari ? 'right' : 'center');
  }
  const cardHTML = $('instCard').innerHTML;
  function restoreCard() { $('instCard').innerHTML = cardHTML; wireInstall(); }
  $('instList').onclick = (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    if (instDone) { instDone = false; restoreCard(); }
    instStep = +li.dataset.i; renderInstall();
  };
  landscapeQ.addEventListener('change', () => { if (!$('installView').hidden) renderInstall(); });
  function go(d) {
    const n = getMocks().length;
    if (instStep + d >= n) { instDone = true; }
    else instStep = Math.max(0, instStep + d);
    renderInstall();
  }
  function wireInstall() {
    $('instNext').onclick = () => go(1);
    $('instBack').onclick = () => go(-1);
    const m = $('instMock');
    let x0 = null;
    m.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
    m.ontouchend = (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    };
  }
  wireInstall();

  function showInstall(open) {
    $('installView').hidden = !open;
    $('home').hidden = open;
    $('settingsView').hidden = true;
    if (open) { instStep = 0; instDone = false; restoreCard(); renderInstall(); window.scrollTo(0, 0); }
    else $('instPointer').toggleAttribute('hidden', true);
  }
  $('instSkip').onclick = () => {
    save(INST_KEY, '1');
    showInstall(false);
    renderInstallEntry();
    if (location.hash) history.replaceState(null, '', location.pathname);
  };

  // Android: Chrome offers its own install dialog (beforeinstallprompt). We hold on
  // to it and show it from our banner and buttons; otherwise the guide explains the menu.
  let bip = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    if (!isAndroid) return;
    e.preventDefault(); bip = e; renderInstallEntry();
  });
  window.addEventListener('appinstalled', () => {
    bip = null; save(INST_KEY, '1'); renderInstallEntry();
    if (!$('installView').hidden) { instDone = true; renderInstall(); }
  });
  async function androidInstall() {
    if (!bip) { showInstall(true); return; }
    const e = bip; bip = null;
    try { await e.prompt(); await e.userChoice; } catch { showInstall(true); }
    renderInstallEntry();
  }

  // Settings button (both platforms) and the home-screen banner (Android only).
  function renderInstallEntry() {
    const out = isStandalone();
    $('showInstall').hidden = !((isIOS || isAndroid) && !out);
    $('instBanner').hidden = !(isAndroid && !out && !load(INST_KEY));
    if (!$('installView').hidden && isAndroid) $('instNow').hidden = !bip;
  }
  $('showInstall').onclick = () => (isAndroid ? androidInstall() : showInstall(true));
  $('instBannerGo').onclick = androidInstall;
  $('instBannerX').onclick = () => { save(INST_KEY, '1'); renderInstallEntry(); };
  $('instNow').onclick = androidInstall;

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  applyStatic();
  renderFmt();
  renderPushStatus();
  // iPhone needs the Home Screen for notifications, so the guide opens by itself there.
  // On Android notifications work in Chrome too, so a small banner offers the install instead.
  if (isIOS && !isStandalone() && !load(INST_KEY)) showInstall(true);
  if (loc) {
    start();
    locate(true); // fresh fix on every open; the saved one shows meanwhile
  } else showNeedLoc();
})();
