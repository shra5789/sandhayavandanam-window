package app.sandhya.wear

import android.content.Context
import android.os.LocaleList
import android.text.format.DateFormat
import app.sandhya.core.Key
import app.sandhya.core.Schedule
import app.sandhya.core.Status
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/**
 * The watch's text, exported from public/i18n.js into assets/i18n.json by wear/tools/gen-i18n.mjs.
 * Every language formats times the same way (5:38 AM / 05:38), as the web app does.
 */
class Text private constructor(private val root: JSONObject) {
    val langs: List<Pair<String, String>> = root.getJSONArray("langs").let { a ->
        (0 until a.length()).map { a.getJSONObject(it).let { o -> o.getString("code") to o.getString("label") } }
    }

    private fun lang(code: String) = root.getJSONObject("text").let { if (it.has(code)) it.getJSONObject(code) else it.getJSONObject("en") }

    fun t(code: String, key: String, vars: Map<String, String> = emptyMap()): String {
        var s = lang(code).getJSONObject("strings").optString(key, key)
        for ((k, v) in vars) s = s.replace("{$k}", v)
        return s
    }
    fun name(code: String, key: Key): String = lang(code).getJSONObject("names").getString(key.id)
    fun rule(code: String, key: Key): String = lang(code).getJSONObject("rules").getString(key.id)
    fun verse(code: String, key: Key): String = lang(code).getJSONObject("verses").getString(key.id)
    fun brand(code: String): String = lang(code).getString("brand")

    fun detect(locales: LocaleList): String {
        for (i in 0 until locales.size()) {
            val c = locales[i].language.lowercase()
            if (langs.any { it.first == c }) return c
        }
        return "en"
    }

    companion object {
        @Volatile private var inst: Text? = null
        fun get(ctx: Context): Text = inst ?: synchronized(this) {
            inst ?: Text(JSONObject(ctx.assets.open("i18n.json").bufferedReader().use { it.readText() })).also { inst = it }
        }
    }
}

/** Everything a screen, tile, complication or reminder needs to show the times. */
class Env(ctx: Context) {
    private val prefs = Prefs(ctx)
    val text = Text.get(ctx)
    val lang: String = prefs.lang ?: text.detect(LocaleList.getDefault())
    val hour12: Boolean = when (prefs.hourFormat) {
        "12" -> true
        "24" -> false
        else -> !DateFormat.is24HourFormat(ctx) // the watch's own 24-hour setting
    }
    val zone: ZoneId = ZoneId.systemDefault()
    val lat: Double? = prefs.lat
    val lng: Double? = prefs.lng
    val hasLocation: Boolean get() = lat != null && lng != null

    fun t(key: String, vararg vars: Pair<String, String>) = text.t(lang, key, vars.toMap())
    fun name(key: Key) = text.name(lang, key)

    private val fmt = DateTimeFormatter.ofPattern(if (hour12) "h:mm a" else "HH:mm", Locale.US)
    fun time(ms: Long): String = fmt.format(Instant.ofEpochMilli(ms).atZone(zone))
    fun range(start: Long, end: Long) = "${time(start)} – ${time(end)}"

    fun status(now: Long): Status? = if (hasLocation) Schedule.status(now, zone, lat!!, lng!!) else null
}

/** 1:05:09 or 05:09, as on the web app. */
fun countdown(ms: Long): String {
    val s = maxOf(0L, ms / 1000)
    val h = s / 3600; val m = (s % 3600) / 60; val sec = s % 60
    return if (h > 0) "%d:%02d:%02d".format(h, m, sec) else "%02d:%02d".format(m, sec)
}
