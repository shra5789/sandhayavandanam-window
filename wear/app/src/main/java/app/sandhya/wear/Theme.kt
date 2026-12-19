package app.sandhya.wear

import androidx.compose.ui.graphics.Color
import app.sandhya.core.Key

/** The web app's palette: each sandhyā has its own glow. */
object Palette {
    val ink = Color(0xFFF6EFE4)
    val muted = Color(0xA0F6EFE4)
    val card = Color(0xFF1E1A2E)
    fun glow(key: Key?) = when (key) {
        Key.PRATAH -> Color(0xFFF4A28C)
        Key.MADHYA -> Color(0xFFFFD27A)
        Key.SAYAM -> Color(0xFFFF9A55)
        null -> Color(0xFFF2A65A)
    }
}
