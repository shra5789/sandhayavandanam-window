// Solar calculations (NOAA / Meeus-style approximation, as used by SunCalc).
// Accurate to within about a minute for normal latitudes — the same source
// data the iOS Weather app's sunrise/sunset figures come from.
(function (global) {
  const PI = Math.PI, rad = PI / 180, dayMs = 864e5;
  const J1970 = 2440588, J2000 = 2451545, J0 = 0.0009;
  const e = rad * 23.4397; // obliquity of the Earth

  const toJulian = (d) => d.valueOf() / dayMs - 0.5 + J1970;
  const fromJulian = (j) => new Date((j + 0.5 - J1970) * dayMs);
  const toDays = (d) => toJulian(d) - J2000;

  const solarMeanAnomaly = (d) => rad * (357.5291 + 0.98560028 * d);
  const eclipticLongitude = (M) =>
    M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) +
    rad * 102.9372 + PI;
  const declination = (l) => Math.asin(Math.sin(e) * Math.sin(l));
  const julianCycle = (d, lw) => Math.round(d - J0 - lw / (2 * PI));
  const approxTransit = (Ht, lw, n) => J0 + (Ht + lw) / (2 * PI) + n;
  const solarTransitJ = (ds, M, L) => J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const hourAngle = (h, phi, d) =>
    Math.acos((Math.sin(h) - Math.sin(phi) * Math.sin(d)) / (Math.cos(phi) * Math.cos(d)));

  /**
   * Sunrise, solar noon and sunset for the local calendar day containing `date`.
   * Returns { sunrise, solarNoon, sunset } as Dates; sunrise/sunset are null
   * during polar day/night.
   */
  function sunTimes(date, lat, lng) {
    const ref = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
    const lw = rad * -lng, phi = rad * lat;
    const d = toDays(ref);
    const n = julianCycle(d, lw);
    const ds = approxTransit(0, lw, n);
    const M = solarMeanAnomaly(ds);
    const L = eclipticLongitude(M);
    const dec = declination(L);
    const Jnoon = solarTransitJ(ds, M, L);
    const w = hourAngle(-0.833 * rad, phi, dec); // refraction + solar disc radius
    if (Number.isNaN(w)) return { sunrise: null, solarNoon: fromJulian(Jnoon), sunset: null };
    const Jset = solarTransitJ(approxTransit(w, lw, n), M, L);
    const Jrise = Jnoon - (Jset - Jnoon);
    return { sunrise: fromJulian(Jrise), solarNoon: fromJulian(Jnoon), sunset: fromJulian(Jset) };
  }

  global.SunCalc = { sunTimes };
})(typeof self !== 'undefined' ? self : globalThis);
