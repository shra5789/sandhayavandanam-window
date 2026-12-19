package app.sandhya.wear

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import app.sandhya.core.Key
import app.sandhya.core.Schedule

/**
 * Reminders 30, 15 and 0 minutes before each uttama kāla, set on the watch itself (no phone or server).
 * One alarm is pending at a time; when it fires it shows the reminder and sets the next.
 */
object Reminders {
    private const val CHANNEL = "uttama"
    const val STALE_MS = 10 * 60 * 1000L // never show a reminder more than 10 minutes late

    fun canExact(ctx: Context): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.S || ctx.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

    fun schedule(ctx: Context) {
        val prefs = Prefs(ctx)
        val am = ctx.getSystemService(AlarmManager::class.java)
        val cancel = PendingIntent.getBroadcast(ctx, 1, Intent(ctx, ReminderReceiver::class.java), PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
        val lat = prefs.lat; val lng = prefs.lng
        if (!prefs.remindersOn || lat == null || lng == null) { cancel?.let { am.cancel(it) }; return }
        val env = Env(ctx)
        val after = maxOf(System.currentTimeMillis(), prefs.lastReminderAt)
        val r = Schedule.nextReminder(after, env.zone, lat, lng) ?: run { cancel?.let { am.cancel(it) }; return }
        val intent = Intent(ctx, ReminderReceiver::class.java)
            .putExtra("at", r.at).putExtra("minutes", r.minutes).putExtra("key", r.window.key.name)
            .putExtra("start", r.window.start).putExtra("end", r.window.end)
        val pi = PendingIntent.getBroadcast(ctx, 1, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        if (canExact(ctx)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, pi)
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, pi) // may be a few minutes late
    }

    fun ensureChannel(ctx: Context, env: Env) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        val ch = NotificationChannel(CHANNEL, env.t("notifications"), NotificationManager.IMPORTANCE_HIGH)
        ch.enableVibration(true)
        nm.createNotificationChannel(ch) // also renames it after a language change
    }

    fun show(ctx: Context, minutes: Int, key: Key, start: Long, end: Long) {
        val env = Env(ctx)
        ensureChannel(ctx, env)
        val body = if (minutes > 0) env.t("nInMin", "m" to minutes.toString(), "range" to env.range(start, end))
        else env.t("nNow", "t" to env.time(end))
        val open = PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_notify)
            .setContentTitle(env.name(key))
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(open)
            .setAutoCancel(true)
            .setTimeoutAfter(maxOf(60_000L, end - System.currentTimeMillis()))
            .build()
        val nmc = NotificationManagerCompat.from(ctx)
        if (nmc.areNotificationsEnabled()) runCatching { nmc.notify("${key.id}-$start", 1, n) }
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val at = intent.getLongExtra("at", 0L)
        val prefs = Prefs(ctx)
        val key = runCatching { Key.valueOf(intent.getStringExtra("key") ?: "") }.getOrNull()
        if (at > prefs.lastReminderAt && key != null && System.currentTimeMillis() - at < Reminders.STALE_MS) {
            Reminders.show(ctx, intent.getIntExtra("minutes", 0), key, intent.getLongExtra("start", 0L), intent.getLongExtra("end", 0L))
        }
        if (at > prefs.lastReminderAt) prefs.lastReminderAt = at
        Refresh.all(ctx) // next alarm; the 0-minute one is also when the tile and complication change
    }
}

/** Boot, clock or time-zone change, app update, or exact-alarm permission granted: set everything again. */
class SystemEventsReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) = Refresh.all(ctx)
}
