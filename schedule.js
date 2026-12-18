// Trikāla sandhyā windows, in ghaṭikās (1 ghaṭikā = 24 minutes).
(function (global) {
  const GHATIKA = 24 * 60 * 1000;

  const SANDHYAS = {
    pratah: {
      name: 'Prātaḥ Sandhyā',
      short: 'Prātaḥ',
      rule: 'Offer arghya while the stars are still visible, before the sun’s disc rises. Sit for gāyatrī japa until sunrise.',
      verse: 'uttamā tārakopetā madhyamā luptatārakā |\nadhamā sūryasahitā prātaḥ sandhyā tridhā smṛtā ||',
    },
    madhya: {
      name: 'Mādhyāhnika',
      short: 'Mādhyāhnika',
      rule: 'Complete before the sun begins its westward descent at solar noon, ahead of tiruvārādhanam and the midday meal.',
      verse: 'madhyāhne madhyabhāskarām',
    },
    sayam: {
      name: 'Sāyaṃ Sandhyā',
      short: 'Sāyaṃ',
      rule: 'Offer arghya while the sun is still clearly above the horizon. Continue gāyatrī japa through twilight until the stars appear.',
      verse: 'uttamā sūryasahitā madhyamā luptabhāskarā |\nadhamā tārakopetā sāyaṃ sandhyā tridhā smṛtā ||',
    },
  };

  /** The three sandhyās for the local calendar day containing `date`. */
  function dayPlan(date, lat, lng) {
    const { sunrise, solarNoon, sunset } = SunCalc.sunTimes(date, lat, lng);
    if (!sunrise || !sunset) return { sun: { sunrise, solarNoon, sunset }, items: [] };
    const r = +sunrise, n = +solarNoon, s = +sunset, G = GHATIKA;
    const mk = (key, start, end, deadline) => ({
      key, ...SANDHYAS[key],
      start: new Date(start), end: new Date(end), deadline: new Date(Math.max(deadline, end)),
    });
    return {
      sun: { sunrise, solarNoon, sunset },
      items: [
        // Last 2 ghaṭikās of the night → sunrise; prāyaścitta within 6 ghaṭikās after.
        mk('pratah', r - 2 * G, r, r + 6 * G),
        // From the 12th ghaṭikā of the day (sunrise + 11) → solar noon;
        // must finish before aparāhṇa (sunset − 8 ghaṭikās).
        mk('madhya', Math.min(r + 11 * G, n - G), n, s - 8 * G),
        // Last 2 ghaṭikās of the day → sunset; prāyaścitta within 6 ghaṭikās after.
        mk('sayam', s - 2 * G, s, s + 6 * G),
      ],
    };
  }

  /** Sandhyās from `fromDate`'s day through `days` days later, in order. */
  function upcoming(fromDate, lat, lng, days = 2) {
    const out = [];
    for (let i = -1; i <= days; i++) {
      const d = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate() + i, 12);
      out.push(...dayPlan(d, lat, lng).items);
    }
    return out.sort((a, b) => a.start - b.start);
  }

  /**
   * What matters right now:
   *  active  – a sandhyā whose uttama kāla is in progress
   *  late    – one whose uttama kāla has passed but prāyaścitta is still possible
   *  next    – the next sandhyā whose uttama kāla hasn't started
   */
  function status(now, lat, lng) {
    const list = upcoming(now, lat, lng);
    const t = +now;
    return {
      active: list.find((x) => x.start <= t && t < x.end) || null,
      late: list.filter((x) => x.end <= t && t < x.deadline).pop() || null,
      next: list.find((x) => x.start > t) || null,
      list,
    };
  }

  global.Sandhya = { GHATIKA, SANDHYAS, dayPlan, upcoming, status };
})(typeof self !== 'undefined' ? self : globalThis);
