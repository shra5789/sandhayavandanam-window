package app.sandhya.core

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** Keys match public/schedule.js and the i18n names. */
enum class Key(val id: String) { PRATAH("pratah"), MADHYA("madhya"), SAYAM("sayam") }

/** One sandhyā: uttama kāla from [start] to [end]; prāyaścitta arghya until [deadline]. Epoch ms. */
data class Window(val key: Key, val start: Long, val end: Long, val deadline: Long)

data class DayPlan(val sun: SunTimes, val items: List<Window>)

/** What matters right now (see public/schedule.js status()). */
data class Status(val active: Window?, val late: Window?, val next: Window?, val list: List<Window>) {
    /** The sandhyā the countdown is about. */
    val hero: Window? get() = active ?: next
}

/** One reminder: [minutes] before [window]'s uttama kāla, at epoch ms [at]. */
data class Reminder(val at: Long, val minutes: Int, val window: Window)

/** Port of public/schedule.js: the Śrī Vaiṣṇava ghaṭikā rules (1 ghaṭikā = 24 minutes). */
object Schedule {
    const val GHATIKA = 24L * 60 * 1000
    val REMIND_MIN = listOf(30, 15, 0)

    fun dayPlan(date: LocalDate, zone: ZoneId, lat: Double, lng: Double): DayPlan {
        val sun = Sun.times(date, zone, lat, lng)
        val r = sun.sunrise ?: return DayPlan(sun, emptyList())
        val s = sun.sunset ?: return DayPlan(sun, emptyList())
        val n = sun.solarNoon
        val g = GHATIKA
        fun mk(key: Key, start: Long, end: Long, deadline: Long) = Window(key, start, end, maxOf(deadline, end))
        return DayPlan(
            sun,
            listOf(
                // Last 2 ghaṭikās of the night → sunrise; prāyaścitta within 6 ghaṭikās after.
                mk(Key.PRATAH, r - 2 * g, r, r + 6 * g),
                // From the 12th ghaṭikā of the day (sunrise + 11) → solar noon; finish before sunset − 8 ghaṭikās.
                mk(Key.MADHYA, minOf(r + 11 * g, n - g), n, s - 8 * g),
                // Last 2 ghaṭikās of the day → sunset; prāyaścitta within 6 ghaṭikās after.
                mk(Key.SAYAM, s - 2 * g, s, s + 6 * g),
            ),
        )
    }

    /** Sandhyās from the day before `now`'s day through `days` days later, in order. */
    fun upcoming(now: Long, zone: ZoneId, lat: Double, lng: Double, days: Int = 2): List<Window> {
        val today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
        return (-1..days).flatMap { dayPlan(today.plusDays(it.toLong()), zone, lat, lng).items }.sortedBy { it.start }
    }

    fun status(now: Long, zone: ZoneId, lat: Double, lng: Double): Status {
        val list = upcoming(now, zone, lat, lng)
        return Status(
            active = list.firstOrNull { it.start <= now && now < it.end },
            late = list.lastOrNull { it.end <= now && now < it.deadline },
            next = list.firstOrNull { it.start > now },
            list = list,
        )
    }

    /** Reminder instants 30, 15 and 0 minutes before each uttama kāla (as worker/reminders.js). */
    fun reminders(now: Long, zone: ZoneId, lat: Double, lng: Double): List<Reminder> =
        upcoming(now, zone, lat, lng)
            .flatMap { w -> REMIND_MIN.map { m -> Reminder(w.start - m * 60_000L, m, w) } }
            .sortedBy { it.at }

    /** The first reminder strictly after `after`, or null. */
    fun nextReminder(after: Long, zone: ZoneId, lat: Double, lng: Double): Reminder? =
        reminders(after, zone, lat, lng).firstOrNull { it.at > after }
}
