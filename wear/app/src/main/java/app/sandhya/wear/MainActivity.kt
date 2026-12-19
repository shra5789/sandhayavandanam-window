package app.sandhya.wear

import android.Manifest
import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Card
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeText
import app.sandhya.core.Schedule
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.Instant

class MainActivity : ComponentActivity() {
    // Bumped on every resume so the screen re-reads location and settings.
    private var version by mutableIntStateOf(0)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme { Home(version, onLocate = ::locate) } }
    }

    override fun onResume() {
        super.onResume()
        version++
        locate() // fresh fix every time the app opens; the saved one shows meanwhile
    }

    private fun locate() {
        lifecycleScope.launch { if (Locator.refresh(this@MainActivity)) version++ }
    }

    @Composable
    private fun Home(version: Int, onLocate: () -> Unit) {
        val env = remember(version) { Env(this) }
        var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
        LaunchedEffect(Unit) {
            while (true) { delay(1000 - System.currentTimeMillis() % 1000); now = System.currentTimeMillis() }
        }
        val askLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { onLocate() }
        val askNotify = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { Refresh.all(this) }
        LaunchedEffect(Unit) {
            if (Build.VERSION.SDK_INT >= 33) askNotify.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
        // Open with the countdown (item 2: label, name, countdown) in the middle of the round screen.
        val listState = rememberScalingLazyListState(initialCenterItemIndex = 2)
        val st = env.status(now)
        val hero = st?.hero
        val glow = Palette.glow(hero?.key)

        Scaffold(timeText = { TimeText() }, positionIndicator = { PositionIndicator(scalingLazyListState = listState) }) {
            ScalingLazyColumn(state = listState, modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                if (!env.hasLocation) {
                    item { Text(env.t("whereTitle"), fontSize = 18.sp, textAlign = TextAlign.Center) }
                    item { Text(env.t("whereBody"), fontSize = 12.sp, color = Palette.muted, textAlign = TextAlign.Center) }
                    item {
                        Chip(
                            label = { Text(if (Locator.hasPermission(this@MainActivity)) env.t("locating") else env.t("useLoc")) },
                            onClick = { askLocation.launch(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION)) },
                            colors = ChipDefaults.primaryChipColors(backgroundColor = glow),
                        )
                    }
                    return@ScalingLazyColumn
                }
                if (hero == null || st == null) {
                    item { Text(env.t("noSunTitle"), fontSize = 16.sp, textAlign = TextAlign.Center) }
                    item { Text(env.t("noSunBody"), fontSize = 12.sp, color = Palette.muted, textAlign = TextAlign.Center) }
                } else {
                    val active = st.active != null
                    val zoneToday = Instant.ofEpochMilli(now).atZone(env.zone).toLocalDate()
                    val sameDay = Instant.ofEpochMilli(hero.start).atZone(env.zone).toLocalDate() == zoneToday
                    item {
                        Text(
                            (if (active) env.t("uttamaNow") else env.t(if (sameDay) "next" else "nextTomorrow")).uppercase(),
                            fontSize = 10.sp, color = Palette.muted, letterSpacing = 1.5.sp, textAlign = TextAlign.Center,
                        )
                    }
                    item { Text(env.name(hero.key), fontSize = 17.sp, textAlign = TextAlign.Center) }
                    // Countdown centred, with "left" on its own line below it.
                    item {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                            Text(
                                countdown((if (active) hero.end else hero.start) - now),
                                fontSize = 34.sp, fontWeight = FontWeight.Light, color = Palette.ink, textAlign = TextAlign.Center,
                            )
                            if (active) Text(env.t("left"), fontSize = 11.sp, color = Palette.muted, textAlign = TextAlign.Center)
                        }
                    }
                    item {
                        Text(
                            if (active) env.t("offerBefore", "t" to env.time(hero.end)) else env.t("uttamaRange", "range" to env.range(hero.start, hero.end)),
                            fontSize = 12.sp, color = Palette.muted, textAlign = TextAlign.Center,
                        )
                    }
                    val late = st.late
                    if (late != null && !active) {
                        item {
                            Text(
                                env.t("late", "name" to env.name(late.key), "t" to env.time(late.deadline), "left" to countdown(late.deadline - now)),
                                fontSize = 11.sp, color = glow, textAlign = TextAlign.Center, modifier = Modifier.padding(horizontal = 8.dp),
                            )
                        }
                    }
                    // The day of the sandhyā in focus.
                    val focus = st.active ?: late ?: st.next ?: hero
                    val focusDay = Instant.ofEpochMilli(focus.start).atZone(env.zone).toLocalDate()
                    val plan = Schedule.dayPlan(focusDay, env.zone, env.lat!!, env.lng!!)
                    if (focusDay == zoneToday) item { Text(env.t("today").uppercase(), fontSize = 10.sp, color = Palette.muted, letterSpacing = 1.5.sp) }
                    for (w in plan.items) {
                        item {
                            val isNow = st.active?.start == w.start
                            val done = w.deadline <= now
                            Card(onClick = {}, modifier = Modifier.fillMaxWidth()) {
                                Column {
                                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                        Text(env.name(w.key) + if (isNow) " · ${env.t("now")}" else "", fontSize = 13.sp,
                                            color = if (isNow) Palette.glow(w.key) else if (done) Palette.muted else Palette.ink)
                                    }
                                    Text(env.range(w.start, w.end), fontSize = 12.sp, color = if (done) Palette.muted else Palette.ink)
                                    Text(env.t("prayBy", "t" to env.time(w.deadline)), fontSize = 10.sp, color = Palette.muted)
                                }
                            }
                        }
                    }
                    item {
                        Text(
                            "${env.t("sunrise")} ${env.time(plan.sun.sunrise ?: 0)} · ${env.t("sunset")} ${env.time(plan.sun.sunset ?: 0)}",
                            fontSize = 10.sp, color = Palette.muted, textAlign = TextAlign.Center,
                        )
                    }
                    item { Text(env.text.verse(env.lang, hero.key), fontSize = 11.sp, color = Palette.ink, textAlign = TextAlign.Center, modifier = Modifier.padding(horizontal = 10.dp)) }
                    item { Text(env.text.rule(env.lang, hero.key), fontSize = 10.sp, color = Palette.muted, textAlign = TextAlign.Center, modifier = Modifier.padding(horizontal = 10.dp)) }
                }
                item {
                    Chip(
                        label = { Text(env.t("settings")) },
                        onClick = { startActivity(Intent(this@MainActivity, SettingsActivity::class.java)) },
                        colors = ChipDefaults.secondaryChipColors(),
                    )
                }
            }
        }
    }
}
