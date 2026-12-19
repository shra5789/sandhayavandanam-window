package app.sandhya.core

import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import kotlin.math.PI
import kotlin.math.acos
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.sin

/** Sunrise, solar noon and sunset as epoch milliseconds; sunrise/sunset are null in polar day or night. */
data class SunTimes(val sunrise: Long?, val solarNoon: Long, val sunset: Long?)

/**
 * Port of public/sun.js (NOAA / Meeus-style approximation, as used by SunCalc).
 * Kept line-for-line so the watch and the web app agree; GoldenTest checks it against the JavaScript.
 */
object Sun {
    private const val RAD = PI / 180
    private const val DAY_MS = 864e5
    private const val J1970 = 2440588.0
    private const val J2000 = 2451545.0
    private const val J0 = 0.0009
    private const val E = RAD * 23.4397 // obliquity of the Earth

    private fun toJulian(ms: Double) = ms / DAY_MS - 0.5 + J1970
    // JavaScript's new Date(x) truncates toward zero.
    private fun fromJulian(j: Double): Long = ((j + 0.5 - J1970) * DAY_MS).let { if (it < 0) -(-it).toLong() else it.toLong() }
    private fun toDays(ms: Double) = toJulian(ms) - J2000

    private fun solarMeanAnomaly(d: Double) = RAD * (357.5291 + 0.98560028 * d)
    private fun eclipticLongitude(m: Double) =
        m + RAD * (1.9148 * sin(m) + 0.02 * sin(2 * m) + 0.0003 * sin(3 * m)) + RAD * 102.9372 + PI
    private fun declination(l: Double) = asin(sin(E) * sin(l))
    // Math.round in JavaScript rounds .5 up, like floor(x + 0.5).
    private fun julianCycle(d: Double, lw: Double) = kotlin.math.floor(d - J0 - lw / (2 * PI) + 0.5)
    private fun approxTransit(ht: Double, lw: Double, n: Double) = J0 + (ht + lw) / (2 * PI) + n
    private fun solarTransitJ(ds: Double, m: Double, l: Double) = J2000 + ds + 0.0053 * sin(m) - 0.0069 * sin(2 * l)
    private fun hourAngle(h: Double, phi: Double, d: Double) =
        acos((sin(h) - sin(phi) * sin(d)) / (cos(phi) * cos(d)))

    /** For the local calendar day `date` in `zone` (the JavaScript uses that day's local noon). */
    fun times(date: LocalDate, zone: ZoneId, lat: Double, lng: Double): SunTimes {
        val ref = date.atTime(LocalTime.NOON).atZone(zone).toInstant().toEpochMilli().toDouble()
        val lw = RAD * -lng
        val phi = RAD * lat
        val d = toDays(ref)
        val n = julianCycle(d, lw)
        val ds = approxTransit(0.0, lw, n)
        val m = solarMeanAnomaly(ds)
        val l = eclipticLongitude(m)
        val dec = declination(l)
        val jNoon = solarTransitJ(ds, m, l)
        val w = hourAngle(-0.833 * RAD, phi, dec) // refraction + solar disc radius
        if (w.isNaN()) return SunTimes(null, fromJulian(jNoon), null)
        val jSet = solarTransitJ(approxTransit(w, lw, n), m, l)
        val jRise = jNoon - (jSet - jNoon)
        return SunTimes(fromJulian(jRise), fromJulian(jNoon), fromJulian(jSet))
    }

}
