package app.sandhya.wear

import android.content.ComponentName
import android.content.Context
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester

/** After a new location, setting or window: reschedule reminders and redraw the tile and complication. */
object Refresh {
    fun all(ctx: Context) {
        Reminders.schedule(ctx)
        runCatching { TileService.getUpdater(ctx).requestUpdate(SandhyaTileService::class.java) }
        runCatching {
            ComplicationDataSourceUpdateRequester
                .create(ctx, ComponentName(ctx, CountdownComplicationService::class.java))
                .requestUpdateAll()
        }
    }
}
