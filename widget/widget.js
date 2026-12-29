// Sandhyā: countdown to the next uttama kāla of trikāla sandhyāvandanam (Śrī Vaiṣṇava ghaṭikā timings).
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const pin = (...kids) => ZStack({ align: "topLeading", ...FULL, frameAlign: "topLeading" }, kids);
const DAY = 86400000, G = 24 * 60000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));

// Sun times (NOAA / SunCalc), for the calendar day `day` at the place. Same maths as the web app.
const rad = Math.PI / 180, J2000 = 2451545, J0 = 0.0009, OBL = rad * 23.4397;
function sunTimes(day, lat, lng) {
  const ref = day * DAY + DAY / 2 - (lng / 15) * 3600000;           // local solar noon of that day
  const fromJ = j => (j + 0.5 - 2440588) * DAY, lw = rad * -lng, phi = rad * lat;
  const d = ref / DAY - 0.5 + 2440588 - J2000, n = Math.round(d - J0 - lw / (2 * Math.PI));
  const ds = J0 + lw / (2 * Math.PI) + n, M = rad * (357.5291 + 0.98560028 * ds);
  const L = M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(OBL) * Math.sin(L)), transit = x => J2000 + x + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const noon = transit(ds), w = Math.acos((Math.sin(-0.833 * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
  if (Number.isNaN(w)) return null;
  const set = transit(J0 + (w + lw) / (2 * Math.PI) + n);
  return { rise: fromJ(noon - (set - noon)), noon: fromJ(noon), set: fromJ(set) };
}
const NAMES = { pratah: ["Prātaḥ sandhyā", "Prātaḥ"], madhya: ["Mādhyāhnika", "Mādhyāhnika"], sayam: ["Sāyaṃ sandhyā", "Sāyaṃ"] };
const HUE = { pratah: "#F4A88A", madhya: "#F2CF6B", sayam: "#EE9467" };
function dayPlan(day, lat, lng) {
  const s = sunTimes(day, lat, lng);
  if (!s) return null;
  const mk = (key, start, end, deadline) => ({ key, name: NAMES[key][0], short: NAMES[key][1], start, end, deadline: Math.max(deadline, end), day });
  return { sun: s, items: [mk("pratah", s.rise - 2 * G, s.rise, s.rise + 6 * G), mk("madhya", Math.min(s.rise + 11 * G, s.noon - G), s.noon, s.set - 8 * G), mk("sayam", s.set - 2 * G, s.set, s.set + 6 * G)] };
}
// What matters now: the window in progress, else the next one; and a missed one that still allows prāyaścitta.
function statusOf(ctx) {
  const st = ctx.state;
  if (st.lat == null) return null;
  const zone = st.zone || ctx.timeZone, today = dayOf(ctx.now, zone), t = ctx.now, plans = {};
  for (let d = today - 1; d <= today + 2; d++) plans[d] = dayPlan(d, st.lat, st.lng);
  const list = Object.values(plans).flatMap(p => (p ? p.items : [])).sort((a, b) => a.start - b.start);
  const active = list.find(x => x.start <= t && t < x.end), next = list.find(x => x.start > t);
  const late = active ? null : list.filter(x => x.end <= t && t < x.deadline).pop();
  const focus = active || next;
  return { zone, today, list, active, next, late, focus, plan: focus ? plans[focus.day] : plans[today], target: active ? active.end : next?.start };
}

// Look: twilight ground, warm ink, each sandhyā in its own hue.
const INK = "#F7EFE6", GRAY = "#F7EFE6B8", MUTED = "#F7EFE694", GROUND = { light: "#2B2046", dark: "#171127" };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const timer = (ms, font, o = {}) => Text({ date: ms, style: "timer" }, { font, weight: "bold", color: INK, monospacedDigit: true, lineLimit: 1, minScale: 0.6, accentable: true, ...LEFT, ...o });
const clock = (ctx, zone) => formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units?.hours !== 24, timeZone: zone });
const span = (ctx, zone, a, b) => { const f = clock(ctx, zone); try { return f.formatRange(new Date(a), new Date(b)); } catch { return f.format(a) + " – " + f.format(b); } };

// The motif: the sun's path over the horizon, the three windows on it, a dot for now.
function arc(ctx, s, w, h) {
  // The sun's height as an even wave, highest at solar noon. Only the part with the sandhyās shows:
  // from an hour before the morning window to an hour after the evening one, the same span on both sides of noon.
  const plan = s?.plan, noon = plan ? plan.sun.noon : 0, D = plan ? plan.sun.set - plan.sun.rise : DAY / 2;
  const m = 7, half = D / 2 + 2 * G + 60 * 60000, from = noon - half, to = noon + half;
  const cos = ms => Math.cos(2 * Math.PI * (ms - noon) / DAY), low = cos(from);
  const pt = ms => [(m + (w - 2 * m) * (ms - from) / (to - from)) / w, (m + (1 - cos(ms)) / (1 - low) * (h - 2 * m)) / h];
  const curve = (a, b, steps) => [["M", ...pt(a)], ...Array.from({ length: steps }, (_, i) => ["L", ...pt(a + (b - a) * (i + 1) / steps)])];
  const draw = (d, color, lineWidth) => Path({ d, stroke: color, lineWidth, lineCap: "round", width: w, height: h });
  const rise = noon - D / 2, set = noon + D / 2, horizon = pt(rise)[1] * h;
  const segs = plan ? plan.items.map(x => draw(curve(x.start, x.end, 12), x === s.focus ? HUE[x.key] : { color: INK, opacity: 0.45 }, x === s.focus ? 8 : 6)) : [];
  const now = plan && ctx.now >= from && ctx.now <= to ? pt(ctx.now) : null;
  return ZStack({ align: "topLeading", width: w, height: h, label: "Sun's path and today's sandhyā windows" },
    Rectangle({ fill: { color: INK, opacity: 0.3 }, width: w, height: 1.5, offset: { x: 0, y: horizon - 0.75 } }),
    draw(curve(from, to, 64), { color: INK, opacity: 0.14 }, 4),
    draw(curve(rise, set, 40), { color: INK, opacity: 0.3 }, 4), ...segs,
    now ? Circle({ fill: INK, width: 12, height: 12, offset: { x: now[0] * w - 6, y: now[1] * h - 6 } }) : null);
}
// The hero: which sandhyā, whether it starts or ends, and the live countdown.
function lead(ctx, s, size, nameFont, long, labelFont) {
  const f = s?.focus, color = f ? HUE[f.key] : INK;
  const name = !s ? "Sandhyā" : f ? (long ? f.name : f.short) : "No sunrise";
  const label = !s ? (ctx.state.missing ? "City not found" : "Waiting for place") : !f ? "No sandhyā today" : s.active ? "Uttama kāla left" : "Uttama kāla in";
  return VStack({ align: "leading", spacing: 6, ...LEFT },
    t(name, nameFont, "semibold", { color, minScale: 0.8 }), VStack({ align: "leading", spacing: 2, ...LEFT }, second(label, labelFont),
    s?.target ? timer(s.target, size, { contentTransition: "numericText" }) : t("—", size, "bold", { accentable: true })));
}
const times = (ctx, s, font) => second(s?.focus ? span(ctx, s.zone, s.focus.start, s.focus.end) : " ", font, { color: MUTED, ...LEFT });
const lateLine = (ctx, s, font) => second(s?.late ? "Prāyaścitta by " + clock(ctx, s.zone).format(s.late.deadline) : " ", font, { color: s?.late ? HUE[s.late.key] : MUTED, ...LEFT, minScale: 0.7 });
const refresh = () => Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh location", font: 17, color: GRAY, width: 32, height: 32, frameAlign: "topTrailing" }));
// One row for each of today's windows: a mark for its state, its name, the prāyaścitta deadline, its times.
function row(ctx, s, x, h) {
  const done = ctx.now >= x.end, now = x === s.active, mark = now ? Icon("sun", { font: 17, style: "fill", color: HUE[x.key], label: "Now" }) : done ? Icon("check", { font: 17, color: MUTED, label: "Passed" }) : Icon("clock", { font: 17, color: GRAY, label: "To come" });
  return HStack({ spacing: 12, height: h, maxWidth: "infinity" }, ZStack({ width: 20 }, mark),
    VStack({ align: "leading", spacing: 6, ...LEFT }, t(x.name, 15, "semibold", { color: now ? HUE[x.key] : done ? GRAY : INK }), second(span(ctx, s.zone, x.start, x.end), 13, { minScale: 0.7 })),
    VStack({ align: "trailing", spacing: 6 }, second("Prāyaścitta", 13, { color: MUTED }), t("by " + clock(ctx, s.zone).format(x.deadline), 13, "semibold", { color: done ? GRAY : INK, monospacedDigit: true })));
}
function rows(ctx, s, h) {
  const items = s?.plan ? s.plan.items : [];
  if (!items.length) return VStack({ ...LEFT, height: h * 3 }, second(s ? "No sunrise or sunset here today" : "Today's three windows show here", 15));
  return VStack({ spacing: 0, ...LEFT }, items.map(x => row(ctx, s, x, h)));
}
function sunBlock(ctx, s) {
  const p = s?.plan?.sun, cell = (label, ms) => VStack({ align: "leading", spacing: 4, ...LEFT }, second(label, 13), t(p ? clock(ctx, s.zone).format(ms) : "—", 15, "semibold", { monospacedDigit: true }));
  return VStack({ align: "leading", spacing: 8, ...LEFT },
    HStack({ spacing: 6 }, Icon("map-pin", { font: 17, color: GRAY }), second(ctx.state.place || "Current location", 13, { privacy: true })),
    HStack({ spacing: 12 }, cell("Sunrise", p?.rise), cell("Solar noon", p?.noon), cell("Sunset", p?.set)));
}

widget = {
  layout: 2,
  settings: { location: { title: "Location", type: "text", default: "", reload: true } },
  perSettings: ["lat", "lng", "zone", "place", "missing"],
  initialState: { lat: null, lng: null, zone: null, place: null, missing: null },
  refreshMinutes: 60,
  async load(ctx) {
    const typed = (settingsOf(ctx).location || "").trim(), st = ctx.state;
    if (typed) {
      const words = typed.split(/\s+/), tries = [typed];
      if (!typed.includes(",") && words.length > 1) tries.push(words.slice(0, -1).join(" ") + ", " + words.at(-1));
      if (!typed.includes(",") && words.length > 2) tries.push(words.slice(0, -2).join(" ") + ", " + words.slice(-2).join(" "));
      const replies = await Promise.all(tries.map(async q => {
        const r = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=" + encodeURIComponent(q));
        if (!r.ok) throw new Error("HTTP " + r.status + " for city lookup: " + (await r.text()).slice(0, 200));
        return (await r.json()).results?.[0];
      }));
      const hit = replies.find(Boolean);
      if (!hit) { Object.assign(st, { lat: null, lng: null, zone: null, place: null, missing: typed }); return; }
      const where = ["US", "CA", "AU"].includes(hit.country_code) ? hit.admin1 : hit.country;
      Object.assign(st, { lat: hit.latitude, lng: hit.longitude, zone: hit.timezone || null, place: hit.name + (where ? ", " + where : ""), missing: null });
      return;
    }
    try {
      const here = await location.current({ maxAge: 900, place: true });
      Object.assign(st, { lat: here.latitude, lng: here.longitude, zone: null, place: here.place?.city || here.place?.name || null, missing: null });
    } catch (e) {
      if (st.lat != null) Object.assign(st, { lat: null, lng: null, place: null });
      throw e;
    }
  },
  // A picture ahead at each window's start and end, and half an hour before each starts.
  timeline(ctx) {
    const s = statusOf(ctx);
    if (!s) return [];
    return s.list.flatMap(x => [x.start - 30 * 60000, x.start, x.end, x.deadline]).filter(at => at > ctx.now).sort((a, b) => a - b).slice(0, 14).map(at => ({ at: at + 1000, state: {} }));
  },
  relevantNow(ctx) { const s = statusOf(ctx); return !!s && (!!s.active || (!!s.next && s.next.start - ctx.now < 30 * 60000)); },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  render(ctx) {
    const f = ctx.family, W = ctx.width, room = ctx.height - 40, s = statusOf(ctx);
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: "#F2B66D", color: INK, lineGap: 3, padding: 4, ...FULL };
    if (f === "small") return VStack({ ...root, align: "leading", spacing: 4 }, lead(ctx, s, 28, 15, false, 13), Spacer({ minLength: 0 }), arc(ctx, s, W - 40, 40));
    if (f === "medium") return HStack({ ...root, spacing: 12, align: "top" },
      VStack({ align: "leading", spacing: 4, width: 156, maxHeight: "infinity" }, lead(ctx, s, 34, 17, false, 15), Spacer({ minLength: 0 }), s?.late ? lateLine(ctx, s, 13) : times(ctx, s, 13)),
      ZStack({ align: "topTrailing", ...FULL }, VStack({ ...FULL, frameAlign: "bottom" }, arc(ctx, s, W - 40 - 168, room)), refresh()));
    const top = (button) => ZStack({ align: "topTrailing", ...LEFT }, VStack({ align: "leading", spacing: 8, ...LEFT }, lead(ctx, s, 48, 20, true, 15), times(ctx, s, 15), lateLine(ctx, s, 15)), button ? refresh() : null);
    if (f === "extraWide") {
      const cw = (W - 40 - 32) / 2, rh = 52;
      return HStack({ ...root, spacing: 32, align: "top" },
        VStack({ align: "leading", spacing: 12, width: cw, maxHeight: "infinity" }, top(false), Spacer({ minLength: 0 }), arc(ctx, s, cw, room - 161)),
        ZStack({ align: "topTrailing", width: cw, maxHeight: "infinity" }, VStack({ align: "leading", spacing: 16, ...FULL, padding: { top: 36 } }, rows(ctx, s, rh), Spacer({ minLength: 0 }), sunBlock(ctx, s)), refresh()));
    }
    const xl = f === "extraLarge", rh = xl ? 52 : 48, extra = xl ? 70 : 0;
    return VStack({ ...root, align: "leading", spacing: 12 }, top(true), arc(ctx, s, W - 40, room - 137 - 3 * rh - 24 - extra - (xl ? 12 : 0)), rows(ctx, s, rh), xl ? sunBlock(ctx, s) : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const s = statusOf(ctx); return VStack({ spacing: 0 }, Icon("sun-horizon", { font: 17, label: s?.focus ? s.focus.name : "Sandhyā" }), s?.target ? Text({ date: s.target, style: "timer" }, { font: 15, weight: "semibold", monospacedDigit: true, lineLimit: 1, minScale: 0.6, textAlign: "center" }) : Text("—", { font: 15 })); },
    rectangular: ctx => { const s = statusOf(ctx), f = s?.focus;
      return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(f ? f.name : "Sandhyā", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        s?.target ? Text({ date: s.target, style: "timer" }, { font: 15, monospacedDigit: true, lineLimit: 1 }) : Text(s ? "No sandhyā today" : "Waiting for location", { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text(f ? (s.active ? "Uttama kāla now" : span(ctx, s.zone, f.start, f.end)) : " ", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const s = statusOf(ctx), f = s?.focus; return f && s.target ? HStack(Text(f.short + (s.active ? " ends" : "")), Text({ date: s.target, style: "timer" })) : Text("Sandhyā"); },
  },
};
