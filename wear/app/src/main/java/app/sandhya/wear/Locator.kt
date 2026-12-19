package app.sandhya.wear

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull

/** A fresh position each time the app opens (the watch's GPS, or the phone's through Play services). */
object Locator {
    fun hasPermission(ctx: Context) =
        ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

    /** Returns true if a position was saved. */
    @SuppressLint("MissingPermission")
    suspend fun refresh(ctx: Context): Boolean {
        if (!hasPermission(ctx)) return false
        val client = LocationServices.getFusedLocationProviderClient(ctx)
        val cts = CancellationTokenSource()
        val loc = runCatching {
            withTimeoutOrNull(20_000) {
                client.getCurrentLocation(Priority.PRIORITY_BALANCED_POWER_ACCURACY, cts.token).await()
            }
        }.getOrNull().also { if (it == null) cts.cancel() }
            ?: runCatching { client.lastLocation.await() }.getOrNull()
            ?: return false
        Prefs(ctx).saveLocation(loc.latitude, loc.longitude)
        Refresh.all(ctx)
        return true
    }
}
