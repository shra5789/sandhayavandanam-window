package app.sandhya.wear

import android.content.Context
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.github.takahirom.roborazzi.RobolectricDeviceQualifiers
import com.github.takahirom.roborazzi.captureScreenRoboImage
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowLooper

/**
 * Renders the watch screens (round Galaxy-Watch-sized display) to build/outputs/roborazzi/,
 * in every language, so the layout can be checked without a watch.
 */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = RobolectricDeviceQualifiers.WearOSLargeRound)
class ScreensTest {
    private val ctx: Context = ApplicationProvider.getApplicationContext()

    private fun seed(lang: String, located: Boolean = true) {
        ctx.getSharedPreferences("sandhya", Context.MODE_PRIVATE).edit().clear().commit()
        val p = Prefs(ctx)
        if (located) p.saveLocation(13.0827, 80.2707) // Chennai
        p.lang = lang
    }

    private fun shoot(cls: Class<out android.app.Activity>, name: String) {
        ActivityScenario.launch(cls).use {
            ShadowLooper.idleMainLooper(2, java.util.concurrent.TimeUnit.SECONDS)
            captureScreenRoboImage("build/outputs/roborazzi/$name.png")
        }
    }

    @Test fun homeInEveryLanguage() {
        for (lang in listOf("en", "sa", "ta", "te", "kn", "ml")) {
            seed(lang)
            shoot(MainActivity::class.java, "home-$lang")
        }
    }

    @Test fun homeScrolledToTheDay() {
        seed("en")
        ActivityScenario.launch(MainActivity::class.java).use { sc ->
            ShadowLooper.idleMainLooper(2, java.util.concurrent.TimeUnit.SECONDS)
            for (i in 1..3) {
                sc.onActivity { a ->
                    val v = a.window.decorView
                    val down = android.os.SystemClock.uptimeMillis()
                    fun ev(action: Int, y: Float, t: Long) = android.view.MotionEvent.obtain(down, down + t, action, v.width / 2f, y, 0)
                    v.dispatchTouchEvent(ev(android.view.MotionEvent.ACTION_DOWN, v.height * 0.8f, 0))
                    for (k in 1..10) v.dispatchTouchEvent(ev(android.view.MotionEvent.ACTION_MOVE, v.height * (0.8f - 0.05f * k), 16L * k))
                    v.dispatchTouchEvent(ev(android.view.MotionEvent.ACTION_UP, v.height * 0.3f, 176))
                }
                ShadowLooper.idleMainLooper(1, java.util.concurrent.TimeUnit.SECONDS)
                captureScreenRoboImage("build/outputs/roborazzi/home-en-scroll$i.png")
            }
        }
    }

    @Test fun firstRunAsksForLocation() {
        seed("en", located = false)
        shoot(MainActivity::class.java, "home-nolocation")
    }

    @Test fun settings() {
        for (lang in listOf("en", "ta")) {
            seed(lang)
            shoot(SettingsActivity::class.java, "settings-$lang")
        }
    }
}
