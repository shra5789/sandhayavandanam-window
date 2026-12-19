package app.sandhya.wear

import android.app.PendingIntent
import android.content.Intent
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.CountDownTimeReference
import androidx.wear.watchface.complications.data.LongTextComplicationData
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.data.TimeDifferenceComplicationText
import androidx.wear.watchface.complications.data.TimeDifferenceStyle
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import app.sandhya.core.Key
import java.time.Instant
import java.util.concurrent.TimeUnit

/**
 * Watch-face complication: a countdown to the next uttama kāla (or to its end while it is on).
 * The watch face counts it down itself, so it costs no battery between updates.
 */
class CountdownComplicationService : SuspendingComplicationDataSourceService() {
    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? =
        build(request.complicationType, System.currentTimeMillis())

    override fun getPreviewData(type: ComplicationType): ComplicationData? {
        val env = Env(this)
        val start = System.currentTimeMillis() + 75 * 60_000L
        return data(type, env, Key.PRATAH, start, false)
    }

    private fun build(type: ComplicationType, now: Long): ComplicationData? {
        val env = Env(this)
        val st = env.status(now) ?: return noData(type, env)
        val hero = st.hero ?: return noData(type, env)
        val active = st.active != null
        return data(type, env, hero.key, if (active) hero.end else hero.start, active)
    }

    private fun data(type: ComplicationType, env: Env, key: Key, target: Long, active: Boolean): ComplicationData? {
        val name = env.name(key)
        val short = name.substringBefore(' ')
        val tap = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val ref = CountDownTimeReference(Instant.ofEpochMilli(target))
        val desc = PlainComplicationText.Builder(name).build()
        return when (type) {
            ComplicationType.SHORT_TEXT -> ShortTextComplicationData.Builder(
                TimeDifferenceComplicationText.Builder(TimeDifferenceStyle.SHORT_DUAL_UNIT, ref)
                    .setMinimumTimeUnit(TimeUnit.MINUTES).build(),
                desc,
            ).setTitle(PlainComplicationText.Builder(if (active) env.t("now") else short).build())
                .setTapAction(tap).build()
            ComplicationType.LONG_TEXT -> LongTextComplicationData.Builder(
                TimeDifferenceComplicationText.Builder(TimeDifferenceStyle.SHORT_DUAL_UNIT, ref)
                    .setMinimumTimeUnit(TimeUnit.MINUTES)
                    .setText(if (active) "^1 ${env.t("left")}" else "^1").build(),
                desc,
            ).setTitle(PlainComplicationText.Builder(name).build())
                .setTapAction(tap).build()
            else -> null
        }
    }

    private fun noData(type: ComplicationType, env: Env): ComplicationData? {
        val tap = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val txt = PlainComplicationText.Builder("—").build()
        val desc = PlainComplicationText.Builder(env.text.brand(env.lang)).build()
        return when (type) {
            ComplicationType.SHORT_TEXT -> ShortTextComplicationData.Builder(txt, desc).setTapAction(tap).build()
            ComplicationType.LONG_TEXT -> LongTextComplicationData.Builder(desc, desc).setTapAction(tap).build()
            else -> null
        }
    }
}
