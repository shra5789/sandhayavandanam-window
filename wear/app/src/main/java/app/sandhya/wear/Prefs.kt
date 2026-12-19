package app.sandhya.wear

import android.content.Context

/** Small settings store. Coordinates are kept as strings so no precision is lost. */
class Prefs(ctx: Context) {
    private val sp = ctx.applicationContext.getSharedPreferences("sandhya", Context.MODE_PRIVATE)

    val lat: Double? get() = sp.getString("lat", null)?.toDoubleOrNull()
    val lng: Double? get() = sp.getString("lng", null)?.toDoubleOrNull()
    val hasLocation: Boolean get() = lat != null && lng != null

    fun saveLocation(lat: Double, lng: Double) {
        sp.edit().putString("lat", lat.toString()).putString("lng", lng.toString())
            .putLong("locTs", System.currentTimeMillis()).apply()
    }

    /** Language code, or null to follow the watch's language. */
    var lang: String?
        get() = sp.getString("lang", null)
        set(v) = sp.edit().putString("lang", v).apply()

    /** "auto", "12" or "24". */
    var hourFormat: String
        get() = sp.getString("hourFormat", "auto") ?: "auto"
        set(v) = sp.edit().putString("hourFormat", v).apply()

    var remindersOn: Boolean
        get() = sp.getBoolean("reminders", true)
        set(v) = sp.edit().putBoolean("reminders", v).apply()

    /** The last reminder shown, so a rescheduled alarm never repeats it. */
    var lastReminderAt: Long
        get() = sp.getLong("lastReminderAt", 0L)
        set(v) = sp.edit().putLong("lastReminderAt", v).apply()
}
