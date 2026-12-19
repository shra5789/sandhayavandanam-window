package app.sandhya.wear

import androidx.concurrent.futures.CallbackToFutureAdapter
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.sp
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.protolayout.TypeBuilders
import androidx.wear.protolayout.expression.DynamicBuilders.DynamicInstant
import androidx.wear.protolayout.expression.DynamicBuilders.DynamicString
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.ListenableFuture
import java.time.Instant

/**
 * Tile: the next sandhyā, its uttama kāla and a live countdown.
 * The countdown ticks on the watch itself where the system supports dynamic text; elsewhere it shows the
 * time the window starts (or ends) instead, so it is never stale.
 */
class SandhyaTileService : TileService() {
    private val res = "1"

    override fun onTileRequest(requestParams: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> {
        val env = Env(this)
        val now = System.currentTimeMillis()
        val st = env.status(now)
        val hero = st?.hero
        val column = LayoutElementBuilders.Column.Builder()
            .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
        var fresh = 30 * 60_000L

        fun text(s: String, size: Float, color: Int, maxLines: Int = 2) = LayoutElementBuilders.Text.Builder()
            .setText(s).setMaxLines(maxLines)
            .setFontStyle(LayoutElementBuilders.FontStyle.Builder().setSize(sp(size)).setColor(argb(color)).build())
            .build()

        if (hero == null) {
            column.addContent(text(env.text.brand(env.lang), 16f, INK))
            column.addContent(text(if (env.hasLocation) env.t("noSunTitle") else env.t("whereTitle"), 13f, MUTED, 3))
        } else {
            val active = st.active != null
            val target = if (active) hero.end else hero.start
            val glow = glowArgb(hero.key)
            column.addContent(text((if (active) env.t("uttamaNow") else env.t("next")).uppercase(), 11f, MUTED, 1))
            column.addContent(text(env.name(hero.key), 15f, glow))
            column.addContent(LayoutElementBuilders.Spacer.Builder().setHeight(dp(2f)).build())
            column.addContent(countdownText(target, env.time(target)))
            if (active) column.addContent(text(env.t("left"), 11f, MUTED, 1))
            column.addContent(text(env.range(hero.start, hero.end), 12f, INK, 1))
            // Redraw when the window starts or ends (the countdown itself ticks on the watch).
            fresh = (target - now).coerceIn(60_000L, 30 * 60_000L)
        }

        val launch = ActionBuilders.LaunchAction.Builder()
            .setAndroidActivity(ActionBuilders.AndroidActivity.Builder().setPackageName(packageName).setClassName(MainActivity::class.java.name).build())
            .build()
        val root = LayoutElementBuilders.Box.Builder()
            .setWidth(androidx.wear.protolayout.DimensionBuilders.expand())
            .setHeight(androidx.wear.protolayout.DimensionBuilders.expand())
            .setModifiers(ModifiersBuilders.Modifiers.Builder()
                .setClickable(ModifiersBuilders.Clickable.Builder().setId("open").setOnClick(launch).build()).build())
            .addContent(column.build())
            .build()

        val tile = TileBuilders.Tile.Builder()
            .setResourcesVersion(res)
            .setFreshnessIntervalMillis(fresh)
            .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(root))
            .build()
        return CallbackToFutureAdapter.getFuture { it.set(tile); "tile" }
    }

    override fun onTileResourcesRequest(requestParams: RequestBuilders.ResourcesRequest): ListenableFuture<ResourceBuilders.Resources> =
        CallbackToFutureAdapter.getFuture { it.set(ResourceBuilders.Resources.Builder().setVersion(res).build()); "resources" }

    /** h:mm:ss / mm:ss until `target`, computed on the watch every second. */
    private fun countdownText(target: Long, fallback: String): LayoutElementBuilders.Text {
        val left = DynamicInstant.platformTimeWithSecondsPrecision()
            .durationUntil(DynamicInstant.withSecondsPrecision(Instant.ofEpochMilli(target)))
        val two = androidx.wear.protolayout.expression.DynamicBuilders.DynamicInt32.IntFormatter.Builder().setMinIntegerDigits(2).build()
        val hours = left.toIntHours()
        val mmss = left.minutesPart.format(two).concat(DynamicString.constant(":")).concat(left.secondsPart.format(two))
        val dyn = DynamicString.onCondition(hours.gt(0))
            .use(hours.format().concat(DynamicString.constant(":")).concat(mmss))
            .elseUse(mmss)
        return LayoutElementBuilders.Text.Builder()
            .setText(TypeBuilders.StringProp.Builder(fallback).setDynamicValue(dyn).build())
            .setLayoutConstraintsForDynamicText(TypeBuilders.StringLayoutConstraint.Builder("00:00:00").build())
            .setFontStyle(LayoutElementBuilders.FontStyle.Builder().setSize(sp(30f)).setColor(argb(INK)).build())
            .build()
    }

    private companion object {
        const val INK = 0xFFF6EFE4.toInt()
        const val MUTED = 0xFFA8A29A.toInt()
        fun glowArgb(key: app.sandhya.core.Key) = when (key) {
            app.sandhya.core.Key.PRATAH -> 0xFFF4A28C.toInt()
            app.sandhya.core.Key.MADHYA -> 0xFFFFD27A.toInt()
            app.sandhya.core.Key.SAYAM -> 0xFFFF9A55.toInt()
        }
    }
}
