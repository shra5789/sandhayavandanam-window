// Sandhyā: countdown to the next uttama kāla of trikāla sandhyāvandanam (Śrī Vaiṣṇava ghaṭikā timings).
// It mirrors the Sandhyā web app: the same twilight colours for each sandhyā, serif names, wording and languages.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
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

// The app's own words, in its six languages (taken from its i18n.js).
const L = {
  en: {"label":"English","locale":"en-US","brand":"Sandhyāvandanam","names":["Prātaḥ Sandhyā","Mādhyāhnika","Sāyaṃ Sandhyā"],"next":"Next","now":"now","kala":"Uttama kāla","left":"left","offerBefore":"Offer arghya before {t}","uttamaRange":"Uttama kāla {r}","prayBy":"Prāyaścitta arghya by {t}","today":"Today","sunrise":"Sūryodaya","noon":"Madhyāhna","sunset":"Sūryāsta","noSun":"No sunrise today","where":"Where are you?"},
  sa: {"label":"संस्कृतम्","locale":"en-US","brand":"सन्ध्यावन्दनम्","names":["प्रातः सन्ध्या","माध्याह्निक","सायं सन्ध्या"],"next":"अनन्तरम्","now":"इदानीम्","kala":"उत्तमकालः","left":"अवशिष्टम्","offerBefore":"{t} पूर्वम् अर्घ्यं प्रदद्यात्","uttamaRange":"उत्तमकालः {r}","prayBy":"प्रायश्चित्तार्घ्यम् — {t} पर्यन्तम्","today":"अद्य","sunrise":"सूर्योदयः","noon":"मध्याह्नः","sunset":"सूर्यास्तः","noSun":"अद्य सूर्योदयः नास्ति","where":"भवान् कुत्र?"},
  ta: {"label":"தமிழ்","locale":"ta-IN-u-nu-latn","brand":"ஸந்த்⁴யாவந்த³நம்","names":["ப்ராத꞉ ஸந்த்⁴யா","மாத்⁴யாஹ்நிக","ஸாயம் ஸந்த்⁴யா"],"next":"அடுத்தது","now":"இப்போது","kala":"உத்தம காலம்","left":"மீதம்","offerBefore":"{t} முன்பாக அர்க்⁴யம் அளிக்கவும்","uttamaRange":"உத்தம காலம் {r}","prayBy":"ப்ராயஶ்சித்த அர்க்⁴யம்: {t} வரை","today":"இன்று","sunrise":"சூரிய உதயம்","noon":"நண்பகல்","sunset":"சூரிய அஸ்தமனம்","noSun":"இன்று சூரிய உதயம் இல்லை","where":"நீங்கள் எங்கே இருக்கிறீர்கள்?"},
  te: {"label":"తెలుగు","locale":"te-IN-u-nu-latn","brand":"సంధ్యావందనం","names":["ప్రాతః సంధ్యా","మాధ్యాహ్నిక","సాయం సంధ్యా"],"next":"తదుపరి","now":"ఇప్పుడు","kala":"ఉత్తమ కాలం","left":"మిగిలి ఉంది","offerBefore":"{t} లోపు అర్ఘ్యం ఇవ్వండి","uttamaRange":"ఉత్తమ కాలం {r}","prayBy":"ప్రాయశ్చిత్త అర్ఘ్యం {t} లోపు","today":"ఈ రోజు","sunrise":"సూర్యోదయం","noon":"మధ్యాహ్నం","sunset":"సూర్యాస్తమయం","noSun":"ఈ రోజు సూర్యోదయం లేదు","where":"మీరు ఎక్కడ ఉన్నారు?"},
  kn: {"label":"ಕನ್ನಡ","locale":"kn-IN-u-nu-latn","brand":"ಸಂಧ್ಯಾವಂದನಂ","names":["ಪ್ರಾತಃ ಸಂಧ್ಯಾ","ಮಾಧ್ಯಾಹ್ನಿಕ","ಸಾಯಂ ಸಂಧ್ಯಾ"],"next":"ಮುಂದಿನದು","now":"ಈಗ","kala":"ಉತ್ತಮ ಕಾಲ","left":"ಬಾಕಿ","offerBefore":"{t} ಒಳಗೆ ಅರ್ಘ್ಯ ನೀಡಿ","uttamaRange":"ಉತ್ತಮ ಕಾಲ {r}","prayBy":"ಪ್ರಾಯಶ್ಚಿತ್ತ ಅರ್ಘ್ಯ {t} ಒಳಗೆ","today":"ಇಂದು","sunrise":"ಸೂರ್ಯೋದಯ","noon":"ಮಧ್ಯಾಹ್ನ","sunset":"ಸೂರ್ಯಾಸ್ತ","noSun":"ಇಂದು ಸೂರ್ಯೋದಯವಿಲ್ಲ","where":"ನೀವು ಎಲ್ಲಿದ್ದೀರಿ?"},
  ml: {"label":"മലയാളം","locale":"ml-IN-u-nu-latn","brand":"സന്ധ്യാവന്ദനം","names":["പ്രാതഃ സന്ധ്യാ","മാധ്യാഹ്നിക","സായം സന്ധ്യാ"],"next":"അടുത്തത്","now":"ഇപ്പോൾ","kala":"ഉത്തമകാലം","left":"ബാക്കി","offerBefore":"{t}-നു മുമ്പ് അർഘ്യം നൽകുക","uttamaRange":"ഉത്തമകാലം {r}","prayBy":"പ്രായശ്ചിത്താർഘ്യം {t} വരെ","today":"ഇന്ന്","sunrise":"സൂര്യോദയം","noon":"നട്ടുച്ച","sunset":"സൂര്യാസ്തമയം","noSun":"ഇന്ന് സൂര്യോദയമില്ല","where":"നിങ്ങൾ എവിടെയാണ്?"},
};
const SA_WEEKDAYS = ["भानुवासरः", "इन्दुवासरः", "भौमवासरः", "सौम्यवासरः", "गुरुवासरः", "भृगुवासरः", "स्थिरवासरः"];
const KEYS = ["pratah", "madhya", "sayam"];
const langOf = ctx => Object.values(L).find(l => l.label === settingsOf(ctx).option) || L.en;
const isSa = l => l === L.sa;

// Sun times (NOAA / SunCalc), for the calendar day `day` at the place. Same maths as the web app.
const rad = Math.PI / 180, J2000 = 2451545, J0 = 0.0009, OBL = rad * 23.4397;
function sunTimes(day, lat, lng) {
  const ref = day * DAY + DAY / 2 - (lng / 15) * 3600000;
  const fromJ = j => (j + 0.5 - 2440588) * DAY, lw = rad * -lng, phi = rad * lat;
  const d = ref / DAY - 0.5 + 2440588 - J2000, n = Math.round(d - J0 - lw / (2 * Math.PI));
  const ds = J0 + lw / (2 * Math.PI) + n, M = rad * (357.5291 + 0.98560028 * ds);
  const Lm = M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(OBL) * Math.sin(Lm)), transit = x => J2000 + x + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * Lm);
  const noon = transit(ds), w = Math.acos((Math.sin(-0.833 * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
  if (Number.isNaN(w)) return null;
  const set = transit(J0 + (w + lw) / (2 * Math.PI) + n);
  return { rise: fromJ(noon - (set - noon)), noon: fromJ(noon), set: fromJ(set) };
}
function dayPlan(day, lat, lng) {
  const s = sunTimes(day, lat, lng);
  if (!s) return null;
  const mk = (i, start, end, deadline) => ({ key: KEYS[i], i, start, end, deadline: Math.max(deadline, end), day });
  return { sun: s, items: [mk(0, s.rise - 2 * G, s.rise, s.rise + 6 * G), mk(1, Math.min(s.rise + 11 * G, s.noon - G), s.noon, s.set - 8 * G), mk(2, s.set - 2 * G, s.set, s.set + 6 * G)] };
}
// What matters now, as in the app: the window in progress, else the next one; and a missed one that still allows prāyaścitta.
function statusOf(ctx) {
  const st = ctx.state;
  if (st.lat == null) return null;
  const zone = st.zone || ctx.timeZone, today = dayOf(ctx.now, zone), t = ctx.now, plans = {};
  for (let d = today - 1; d <= today + 2; d++) plans[d] = dayPlan(d, st.lat, st.lng);
  const list = Object.values(plans).flatMap(p => (p ? p.items : [])).sort((a, b) => a.start - b.start);
  const active = list.find(x => x.start <= t && t < x.end), next = list.find(x => x.start > t);
  const late = active ? null : list.filter(x => x.end <= t && t < x.deadline).pop();
  const focus = active || next, card = active || late || next;
  return { zone, today, list, active, next, late, focus, plan: card ? plans[card.day] : plans[today], target: active ? active.end : next?.start };
}

// The app's palette: the ground shifts with the sandhyā in focus.
const INK = "#F6EFE4", DARK = "#1A1222", DONE = { color: "#F6EFE4", opacity: 0.6 };
const PHASE = { pratah: ["#0D1030", "#4A2B55", "#F4A28C"], madhya: ["#1C2A3F", "#6B5A3A", "#FFD27A"], sayam: ["#1A0F24", "#6A2F2A", "#FF9A55"], none: ["#0E0C1D", "#2A1F45", "#F2A65A"] };
const MUTED = { color: INK, opacity: 0.85 };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const muted = (s, font, o = {}) => t(s, font, "regular", { color: MUTED, ...o });
const serif = (s, font, o = {}) => t(s, font, "medium", { design: "serif", minScale: 0.7, ...o });
const caps = (s, o = {}, font = 13) => t(s, font, "medium", { color: MUTED, textCase: "uppercase", tracking: 2, minScale: 0.8, ...o });
const fill = (str, vars) => str.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
const clock = (ctx, l, zone) => formatOf(l.locale, ctx.units?.hours === 24 ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone } : { hour: "numeric", minute: "2-digit", hour12: true, timeZone: zone });
const span = (ctx, l, zone, a, b) => { const f = clock(ctx, l, zone); return f.format(a) + " – " + f.format(b); };
const dayName = (ctx, l, zone, ms) => { const d = dayOf(ms, zone), date = new Date(d * DAY);
  return isSa(l) ? SA_WEEKDAYS[date.getUTCDay()] + ", " + formatOf("en-US", { day: "numeric", month: "short", timeZone: "UTC" }).format(date) : formatOf(l.locale, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(date); };

// The app's "now" badge, and its eyebrow: "Next", or NOW · Uttama kāla.
const badge = (l, glow) => HStack({ spacing: 6, padding: { horizontal: 10 }, height: 24, background: glow, clip: "capsule" }, Circle({ fill: DARK, width: 7, height: 7 }), t(l.now, 13, "bold", { color: DARK, textCase: "uppercase", tracking: 1.5 }));
const eyebrow = (ctx, s, l, glow, wide, cap = 13) => !s ? caps(l.where, {}, cap) : s.active ? HStack({ spacing: 8 }, badge(l, glow), wide ? caps(l.kala, { color: INK }, cap) : null) : caps(s.focus ? l.next : l.noSun, {}, cap);
// The hero, centred as in the app: eyebrow, the serif name, the countdown, the window line.
function hero(ctx, s, l, glow, o) {
  const f = s?.focus, name = !s ? l.brand : f ? l.names[f.i] : l.noSun;
  const line = !f ? " " : o.range ? span(ctx, l, s.zone, f.start, f.end) : s.active ? (o.short ? l.left : fill(l.offerBefore, { t: clock(ctx, l, s.zone).format(f.end) })) : o.short ? l.kala : fill(l.uttamaRange, { r: span(ctx, l, s.zone, f.start, f.end) });
  return VStack({ spacing: o.gap, align: o.align, maxWidth: "infinity", frameAlign: o.align === "leading" ? "leading" : "center" },
    ZStack({ height: 24 }, eyebrow(ctx, s, l, glow, o.wide, o.cap)),
    serif(name, o.name, { textAlign: o.align === "leading" ? "leading" : "center" }),
    s?.target ? Text({ date: s.target, style: "timer" }, { font: o.count, weight: "light", color: INK, monospacedDigit: true, lineLimit: 1, minScale: 0.6, accentable: true, textAlign: o.align === "leading" ? "leading" : "center", maxWidth: "infinity", frameAlign: o.align === "leading" ? "leading" : "center" })
      : t("—", o.count, "light", { accentable: true }),
    muted(line, o.line, { minScale: 0.75 }));
}
// The app's late banner: a missed window, and when its prāyaścitta arghya is due.
const banner = (ctx, s, l, w) => VStack({ align: "leading", spacing: 4, padding: 12, width: w, background: { color: HUE(s.late), opacity: 0.18 }, border: { color: { color: HUE(s.late), opacity: 0.4 }, width: 1 }, cornerRadius: 16 },
  serif(l.names[s.late.i], 17, { weight: "semibold" }), muted(fill(l.prayBy, { t: clock(ctx, l, s.zone).format(s.late.deadline) }), 13, { lineLimit: 3, color: INK }));
const HUE = x => PHASE[x.key][2];
// The app's day card: each window, its times, its prāyaścitta deadline; NOW on the one in progress, done ones faded.
function row(ctx, s, l, x, h, compact) {
  const now = x === s.active, done = ctx.now >= x.deadline, late = x === s.late, ink = done ? DONE : INK, f = clock(ctx, l, s.zone);
  const sub = compact ? span(ctx, l, s.zone, x.start, x.end) : now ? fill(l.offerBefore, { t: f.format(x.end) }) : fill(l.prayBy, { t: f.format(x.deadline) });
  return VStack({ align: "leading", spacing: 4, height: h, maxWidth: "infinity" },
    HStack({ spacing: 8 }, serif(l.names[x.i], compact ? 15 : 17, { color: now || late ? HUE(x) : ink, weight: now ? "semibold" : "medium", layoutPriority: 1 }), Spacer({ minLength: 4 }),
      compact ? null : t(span(ctx, l, s.zone, x.start, x.end), 13, "regular", { color: ink, monospacedDigit: true })),
    t(sub, 13, "regular", { color: now || (late && !compact) ? HUE(x) : done ? DONE : MUTED, minScale: 0.75 }));
}
function card(ctx, s, l, rh, w) {
  const items = s?.plan ? s.plan.items : [], first = items[0];
  const head = first ? (dayOf(first.start, s.zone) === s.today ? l.today + " · " : "") + dayName(ctx, l, s.zone, first.start + 2 * G) : l.today;
  return VStack({ align: "leading", spacing: 8, padding: 12, width: w, background: { color: "#FFFFFF", opacity: 0.06 }, border: { color: { color: INK, opacity: 0.14 }, width: 1 }, cornerRadius: 16 },
    caps(head, { tracking: 1, minScale: undefined }), items.length ? VStack({ spacing: 8, ...LEFT }, items.map(x => row(ctx, s, l, x, rh, false))) : muted(s ? l.noSun : l.where, 15, { height: rh * 3, ...LEFT }));
}
// The app's sun card, with the sun's path over it.
function sunCard(ctx, s, l, w, arcH) {
  const p = s?.plan?.sun, cell = (label, ms) => VStack({ spacing: 4, maxWidth: "infinity" }, caps(label, { tracking: 0, minScale: undefined, lineLimit: 2, textAlign: "center" }), t(p ? clock(ctx, l, s.zone).format(ms) : "—", 15, "regular", { monospacedDigit: true }));
  return VStack({ spacing: 8, padding: 12, width: w, background: { color: "#FFFFFF", opacity: 0.06 }, border: { color: { color: INK, opacity: 0.14 }, width: 1 }, cornerRadius: 16 },
    arcH > 0 ? arc(ctx, s, w - 24, arcH) : null, HStack({ spacing: 8 }, cell(l.sunrise, p?.rise), cell(l.noon, p?.noon), cell(l.sunset, p?.set)));
}
function arc(ctx, s, w, h) {
  // The sun's height as an even wave, highest at solar noon, from an hour before Prātaḥ to an hour after Sāyaṃ.
  const plan = s?.plan, noon = plan ? plan.sun.noon : 0, D = plan ? plan.sun.set - plan.sun.rise : DAY / 2;
  const m = 7, half = D / 2 + 2 * G + 60 * 60000, from = noon - half, to = noon + half;
  const cos = ms => Math.cos(2 * Math.PI * (ms - noon) / DAY), low = cos(from);
  const pt = ms => [(m + (w - 2 * m) * (ms - from) / (to - from)) / w, (m + (1 - cos(ms)) / (1 - low) * (h - 2 * m)) / h];
  const curve = (a, b, steps) => [["M", ...pt(a)], ...Array.from({ length: steps }, (_, i) => ["L", ...pt(a + (b - a) * (i + 1) / steps)])];
  const draw = (d, color, lineWidth) => Path({ d, stroke: color, lineWidth, lineCap: "round", width: w, height: h });
  const rise = noon - D / 2, set = noon + D / 2, horizon = pt(rise)[1] * h;
  const segs = plan ? plan.items.map(x => draw(curve(x.start, x.end, 12), x === s.focus ? HUE(x) : { color: INK, opacity: 0.45 }, x === s.focus ? 8 : 6)) : [];
  const now = plan && ctx.now >= from && ctx.now <= to ? pt(ctx.now) : null;
  return ZStack({ align: "topLeading", width: w, height: h, label: "Sun's path and today's sandhyā windows" },
    Rectangle({ fill: { color: INK, opacity: 0.3 }, width: w, height: 1.5, offset: { x: 0, y: horizon - 0.75 } }),
    draw(curve(from, to, 64), { color: INK, opacity: 0.14 }, 4), draw(curve(rise, set, 40), { color: INK, opacity: 0.3 }, 4), ...segs,
    now ? Circle({ fill: INK, width: 12, height: 12, offset: { x: now[0] * w - 6, y: now[1] * h - 6 } }) : null);
}
// The app's header: the name on the left, the place on the right (a tap finds the place again).
const place = (ctx, glow) => Button({ action: "refresh" }, HStack({ spacing: 6, height: 32, padding: { leading: 8, trailing: 4 } }, Icon("navigation-arrow", { font: 17, style: "fill", color: glow, label: "Refresh location" }), ctx.state.place ? t(ctx.state.place, 13, "medium", { privacy: true, minScale: 0.8 }) : null));
const header = (ctx, l, glow) => HStack({ spacing: 8, height: 32, maxWidth: "infinity" }, serif(l.brand, 20, { ...LEFT }), place(ctx, glow));

widget = {
  layout: 2,
  settings: {
    location: { title: "Location", type: "text", default: "", reload: true },
    option: { title: "Language", type: "list", choices: Object.values(L).map(l => l.label), default: "English" },
  },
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
  // A picture ahead at each window's start and end, half an hour before each starts, and at each deadline.
  timeline(ctx) {
    const s = statusOf(ctx);
    if (!s) return [];
    return s.list.flatMap(x => [x.start - 30 * 60000, x.start, x.end, x.deadline]).filter(at => at > ctx.now).sort((a, b) => a - b).slice(0, 14).map(at => ({ at: at + 1000, state: {} }));
  },
  relevantNow(ctx) { const s = statusOf(ctx); return !!s && (!!s.active || (!!s.next && s.next.start - ctx.now < 30 * 60000)); },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"], medium: ["refresh"] },
  render(ctx) {
    const f = ctx.family, W = ctx.width, room = ctx.height - 40, s = statusOf(ctx), l = langOf(ctx);
    const [bg1, bg2, glow] = PHASE[s?.focus?.key || "none"];
    const root = { containerBackground: { linear: [bg1, bg2], from: "top", to: "bottom" }, tint: glow, color: INK, lineGap: 3, padding: 4, ...FULL };
    if (f === "small") return VStack({ ...root, spacing: 0 }, hero(ctx, s, l, glow, { align: "center", gap: 4, name: 17, count: 34, line: 13, short: true, cap: 15 }));
    if (f === "medium") {
      const rw = 124;
      return HStack({ ...root, spacing: 16, align: "center" },
        hero(ctx, s, l, glow, { align: "leading", gap: 4, name: 17, count: 34, line: 13, short: true, range: true, cap: 15 }),
        s?.late ? banner(ctx, s, l, rw) : VStack({ spacing: 0, width: rw }, (s?.plan?.items || []).filter(x => x !== s.focus).map(x => row(ctx, s, l, x, room / 2, true))));
    }
    const big = { align: "center", gap: 4, name: 28, count: 48, line: 15, wide: true, cap: 15 };
    if (f === "extraWide") {
      const cw = (W - 40 - 32) / 2;
      return HStack({ ...root, spacing: 32, align: "top" },
        VStack({ spacing: 12, width: cw, maxHeight: "infinity" }, header(ctx, l, glow), hero(ctx, s, l, glow, big), Spacer({ minLength: 0 }), s?.late ? banner(ctx, s, l, cw) : null),
        VStack({ spacing: 12, width: cw, maxHeight: "infinity" }, card(ctx, s, l, 40, cw), Spacer({ minLength: 0 }), sunCard(ctx, s, l, cw, 0)));
    }
    if (f === "extraLarge") return VStack({ ...root, spacing: 12 }, header(ctx, l, glow), hero(ctx, s, l, glow, big),
      card(ctx, s, l, 40, W - 40), Spacer({ minLength: 0 }), sunCard(ctx, s, l, W - 40, 56));
    return VStack({ ...root, spacing: 12 }, ZStack({ align: "topTrailing", maxWidth: "infinity" }, hero(ctx, s, l, glow, { ...big, align: "leading" }), place(ctx, glow)), Spacer({ minLength: 0 }), card(ctx, s, l, 36, W - 40));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const s = statusOf(ctx); return VStack({ spacing: 0 }, Icon("sun-horizon", { font: 17, label: "Next sandhyā" }), s?.target ? Text({ date: s.target, style: "timer" }, { font: 15, weight: "semibold", monospacedDigit: true, lineLimit: 1, minScale: 0.6, textAlign: "center" }) : Text("—", { font: 15 })); },
    rectangular: ctx => { const s = statusOf(ctx), f = s?.focus, l = langOf(ctx);
      return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(f ? l.names[f.i] : l.brand, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        s?.target ? Text({ date: s.target, style: "timer" }, { font: 15, monospacedDigit: true, lineLimit: 1 }) : Text(s ? l.noSun : l.where, { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text(f ? (s.active ? l.kala + " · " + l.now : span(ctx, l, s.zone, f.start, f.end)) : " ", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const s = statusOf(ctx), f = s?.focus, l = langOf(ctx); return f && s.target ? HStack(Text(l.names[f.i] + " "), Text({ date: s.target, style: "timer" })) : Text(l.brand); },
  },
};
