package app.sandhya.wear

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.sp
import androidx.core.app.NotificationManagerCompat
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Switch
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeText
import androidx.wear.compose.material.ToggleChip
import kotlinx.coroutines.launch
import java.util.Locale

class SettingsActivity : ComponentActivity() {
    private var version by mutableIntStateOf(0)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme { SettingsScreen(version) } }
    }

    override fun onResume() { super.onResume(); version++; Refresh.all(this) }

    private fun changed() { version++; Refresh.all(this) }

    @Composable
    private fun SettingsScreen(version: Int) {
        val prefs = remember { Prefs(this) }
        val env = remember(version) { Env(this) }
        val listState = rememberScalingLazyListState()
        val askLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
            lifecycleScope.launch { Locator.refresh(this@SettingsActivity); changed() }
        }
        val askNotify = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { changed() }
        val note = 11.sp

        Scaffold(timeText = { TimeText() }, positionIndicator = { PositionIndicator(scalingLazyListState = listState) }) {
            ScalingLazyColumn(state = listState, modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                item { ListHeader { Text(env.t("settings")) } }

                // Reminders
                item {
                    ToggleChip(
                        checked = prefs.remindersOn,
                        onCheckedChange = {
                            prefs.remindersOn = it
                            if (it && Build.VERSION.SDK_INT >= 33) askNotify.launch(Manifest.permission.POST_NOTIFICATIONS)
                            changed()
                        },
                        label = { Text(env.t("notifications")) },
                        toggleControl = { Switch(checked = prefs.remindersOn) },
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                item { Text(env.t("pushOff"), fontSize = note, color = Palette.muted, textAlign = TextAlign.Center) }
                if (prefs.remindersOn && !NotificationManagerCompat.from(this@SettingsActivity).areNotificationsEnabled()) {
                    item { Text(env.t("wNotifDenied"), fontSize = note, color = Palette.glow(null), textAlign = TextAlign.Center) }
                }
                if (prefs.remindersOn && !Reminders.canExact(this@SettingsActivity)) {
                    item {
                        Chip(
                            label = { Text(env.t("wExact")) },
                            secondaryLabel = { Text(env.t("wExactNote"), maxLines = 3) },
                            onClick = {
                                startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName")))
                            },
                            colors = ChipDefaults.primaryChipColors(backgroundColor = Palette.glow(null)),
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }
                item { Text(env.t("wDoubleNote"), fontSize = note, color = Palette.muted, textAlign = TextAlign.Center) }

                // Location
                item {
                    Chip(
                        label = { Text(env.t("useLoc")) },
                        secondaryLabel = { Text(if (env.hasLocation) coords(env.lat!!, env.lng!!) else "—") },
                        onClick = {
                            if (Locator.hasPermission(this@SettingsActivity)) lifecycleScope.launch { Locator.refresh(this@SettingsActivity); changed() }
                            else askLocation.launch(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION))
                        },
                        colors = ChipDefaults.secondaryChipColors(),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }

                // Time format: Auto, 12-hour or 24-hour
                item { ListHeader { Text(env.t("timeFormat")) } }
                for ((v, key) in listOf("auto" to "auto", "12" to "h12", "24" to "h24")) {
                    item { Choice(env.t(key), prefs.hourFormat == v) { prefs.hourFormat = v; changed() } }
                }
                item { Text(env.t("wAutoNote"), fontSize = note, color = Palette.muted, textAlign = TextAlign.Center) }

                // Language
                item { ListHeader { Text(env.t("language")) } }
                for ((code, label) in env.text.langs) {
                    item { Choice(label, env.lang == code) { prefs.lang = code; changed() } }
                }
            }
        }
    }

    @Composable
    private fun Choice(label: String, on: Boolean, onClick: () -> Unit) {
        Chip(
            label = { Text(label) },
            onClick = onClick,
            colors = if (on) ChipDefaults.primaryChipColors(backgroundColor = Palette.glow(null)) else ChipDefaults.secondaryChipColors(),
            modifier = Modifier.fillMaxWidth(),
        )
    }

    private fun coords(lat: Double, lng: Double): String {
        val ns = if (lat >= 0) "N" else "S"; val ew = if (lng >= 0) "E" else "W"
        return String.format(Locale.US, "%.2f° %s · %.2f° %s", kotlin.math.abs(lat), ns, kotlin.math.abs(lng), ew)
    }
}
