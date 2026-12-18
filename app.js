(() => {
  const $ = (id) => document.getElementById(id);
  const LOC_KEY = 'sandhya.loc', CAL_KEY = 'sandhya.cal', NOTIF_KEY = 'sandhya.notif';
  const REMIND_MIN = [30, 15, 0];
  const CAL_DAYS = 60;

  const fmt = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const fmtDay = (d) => d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
  const pad = (n) => String(n).padStart(2, '0');
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  let loc = load(LOC_KEY);

  // ---------- location ----------
  function locLabel(l) {
    const ns = l.lat >= 0 ? 'N' : 'S', ew = l.lng >= 0 ? 'E' : 'W';
    return `${Math.abs(l.lat).toFixed(2)}° ${ns} · ${Math.abs(l.lng).toFixed(2)}° ${ew}`;
  }

  function locate() {
    if (!navigator.geolocation) { $('locErr').textContent = 'Location is not available in this browser.'; return; }
    $('loc').textContent = 'Locating…';
    navigator.geolocation.getCurrentPosition(
      (p) => {
        loc = { lat: p.coords.latitude, lng: p.coords.longitude, ts: Date.now() };
        save(LOC_KEY, loc);
        start();
      },
      (err) => {
        $('locErr').textContent = err.code === 1
          ? 'Location permission was denied. Allow it in Settings → Privacy & Security → Location Services → Safari Websites.'
          : 'Could not get your location. Try again.';
        if (loc) $('loc').textContent = locLabel(loc); else showNeedLoc();
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 30 * 60 * 1000 }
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
      scheduleInAppNotifications(st.list);
      renderCalStatus();
    }
  }

  // ---------- calendar (.ics) reminders: reliable native iOS alerts ----------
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

  async function exportCalendar() {
    const { text, until } = buildICS();
    const name = 'sandhyavandanam.ics';
    const file = new File([text], name, { type: 'text/calendar' });
    const url = URL.createObjectURL(file);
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
    if (!c) { el.textContent = 'Tap, then choose “Add All”.'; return; }
    const daysLeft = (c.until - Date.now()) / 864e5;
    const moved = loc && distKm(c, loc) > 50;
    if (moved) el.innerHTML = '<b>You have moved since adding reminders — add them again for this location.</b>';
    else if (daysLeft < 7) el.innerHTML = `<b>Reminders run out ${daysLeft <= 0 ? 'now' : 'on ' + new Date(c.until).toLocaleDateString([], { month: 'short', day: 'numeric' })} — add the next batch.</b>`;
    else el.textContent = `Added through ${new Date(c.until).toLocaleDateString([], { month: 'short', day: 'numeric' })}.`;
  }

  // ---------- in-app notifications (only fire while the app is running) ----------
  let timers = [];
  function scheduleInAppNotifications(list) {
    timers.forEach(clearTimeout); timers = [];
    if (!load(NOTIF_KEY) || !('Notification' in window) || Notification.permission !== 'granted') return;
    const now = Date.now();
    for (const x of list) for (const m of REMIND_MIN) {
      const at = +x.start - m * 60000, wait = at - now;
      if (wait <= 0 || wait > 12 * 3600e3) continue;
      timers.push(setTimeout(async () => {
        const body = m ? `Uttama kāla begins in ${m} minutes (${fmt(x.start)} – ${fmt(x.end)}).` : `Uttama kāla begins now — until ${fmt(x.end)}.`;
        const reg = await navigator.serviceWorker?.ready;
        if (reg) reg.showNotification(x.name, { body, tag: `${x.key}-${m}`, icon: 'icons/icon-192.png' });
        else new Notification(x.name, { body });
      }, wait));
    }
  }

  function renderNotifStatus() {
    const el = $('notifStatus'), btn = $('notif');
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (!('Notification' in window)) {
      btn.disabled = true;
      el.textContent = standalone ? 'Notifications are not supported here.' : 'On iPhone, add this page to your Home Screen first (Share → Add to Home Screen).';
      return;
    }
    const on = load(NOTIF_KEY) && Notification.permission === 'granted';
    btn.textContent = on ? 'In-app notifications: on' : 'Also notify while the app is open';
    el.textContent = Notification.permission === 'denied'
      ? 'Notifications are blocked for this app in iOS Settings.'
      : 'iOS pauses web apps in the background, so these only fire while the app is open. Calendar reminders work any time.';
  }

  async function toggleNotif() {
    if (load(NOTIF_KEY) && Notification.permission === 'granted') save(NOTIF_KEY, false);
    else if ((await Notification.requestPermission()) === 'granted') save(NOTIF_KEY, true);
    lastRowsKey = ''; renderNotifStatus(); render();
  }

  // ---------- boot ----------
  let tick;
  function start() {
    $('needLoc').hidden = true; $('app').hidden = false;
    $('loc').textContent = locLabel(loc);
    lastRowsKey = '';
    render();
    clearInterval(tick);
    tick = setInterval(render, 1000);
  }

  $('askLoc').onclick = locate;
  $('loc').onclick = locate;
  $('cal').onclick = exportCalendar;
  $('notif').onclick = toggleNotif;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && loc) { lastRowsKey = ''; render(); } });

  renderNotifStatus();
  if (loc) { start(); if (Date.now() - loc.ts > 6 * 3600e3) locate(); } else showNeedLoc();

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
