package app.sandhya.core

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.abs
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlin.test.fail

/**
 * The watch must give the same windows as the web app. golden.json is what public/sun.js and
 * public/schedule.js compute (regenerate with: node wear/tools/gen-golden.mjs).
 */
class GoldenTest {
    private val cases: JSONArray =
        JSONArray(javaClass.getResource("/golden.json")!!.readText())

    // JVM and V8 trigonometry can differ in the last bit; that is far below a millisecond.
    private fun near(expected: Long?, actual: Long?, what: String) {
        if (expected == null || actual == null) { assertEquals(expected, actual, what); return }
        if (abs(expected - actual) > 1) fail("$what: expected $expected, got $actual")
    }

    private fun JSONObject.optLongOrNull(k: String): Long? = if (isNull(k)) null else getLong(k)

    @Test fun dayPlansMatchTheJavaScript() {
        var checked = 0
        for (i in 0 until cases.length()) {
            val c = cases.getJSONObject(i)
            val zone = ZoneId.of(c.getString("tz"))
            val lat = c.getDouble("lat"); val lng = c.getDouble("lng")
            val days = c.getJSONArray("days")
            for (j in 0 until days.length()) {
                val d = days.getJSONObject(j)
                val tag = "${c.getString("name")} ${d.getString("date")}"
                val p = Schedule.dayPlan(LocalDate.parse(d.getString("date")), zone, lat, lng)
                near(d.optLongOrNull("sunrise"), p.sun.sunrise, "$tag sunrise")
                near(d.getLong("solarNoon"), p.sun.solarNoon, "$tag noon")
                near(d.optLongOrNull("sunset"), p.sun.sunset, "$tag sunset")
                val items = d.getJSONArray("items")
                assertEquals(items.length(), p.items.size, "$tag count")
                for (k in 0 until items.length()) {
                    val e = items.getJSONObject(k); val a = p.items[k]
                    assertEquals(e.getString("key"), a.key.id, "$tag key")
                    near(e.getLong("start"), a.start, "$tag ${a.key} start")
                    near(e.getLong("end"), a.end, "$tag ${a.key} end")
                    near(e.getLong("deadline"), a.deadline, "$tag ${a.key} deadline")
                    checked++
                }
            }
        }
        assertTrue(checked > 2000, "only $checked windows checked")
    }

    @Test fun statusMatchesTheJavaScript() {
        for (i in 0 until cases.length()) {
            val c = cases.getJSONObject(i)
            val zone = ZoneId.of(c.getString("tz"))
            val st = c.getJSONArray("status")
            for (j in 0 until st.length()) {
                val e = st.getJSONObject(j)
                val s = Schedule.status(e.getLong("now"), zone, c.getDouble("lat"), c.getDouble("lng"))
                fun k(w: Window?) = w?.let { "${it.key.id}@${it.start}" }
                fun sameWindow(exp: String?, act: Window?, what: String) {
                    if (exp == null || act == null) { assertEquals(exp, k(act), what); return }
                    val (ek, es) = exp.split("@")
                    assertEquals(ek, act.key.id, what)
                    near(es.toLong(), act.start, what)
                }
                val tag = "${c.getString("name")} @${e.getLong("now")}"
                sameWindow(e.optString("active").ifEmpty { null }.takeUnless { e.isNull("active") }, s.active, "$tag active")
                sameWindow(e.optString("late").takeUnless { e.isNull("late") }, s.late, "$tag late")
                sameWindow(e.optString("next").takeUnless { e.isNull("next") }, s.next, "$tag next")
            }
        }
    }

    @Test fun remindersAre30_15_0MinutesBeforeEachWindow() {
        val zone = ZoneId.of("Asia/Kolkata")
        val now = 1_797_552_000_000L // 2026-12-19
        val next = Schedule.nextReminder(now, zone, 13.0827, 80.2707)!!
        val r = Schedule.reminders(now, zone, 13.0827, 80.2707).filter { it.window == next.window }
        assertEquals(listOf(30, 15, 0), r.map { it.minutes })
        r.forEach { assertEquals(it.window.start - it.minutes * 60_000L, it.at) }
        assertTrue(next.at > now)
    }
}
