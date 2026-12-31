package expo.modules.dayswidgets

import android.content.Context
import android.util.Log
import android.view.MotionEvent
import android.view.View
import android.widget.FrameLayout
import android.widget.RemoteViews
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.glance.appwidget.ExperimentalGlanceRemoteViewsApi
import androidx.glance.appwidget.GlanceRemoteViews
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Widgets drawn inside the app's screens by the widgets' own code (WidgetBody), so a
 * preview is exactly what the home screen will show: same design, sizes and words.
 * Used by the set-up screen and by the app's Widget Studio (src/services/widgets).
 */
@OptIn(ExperimentalGlanceRemoteViewsApi::class)
internal object WidgetPreviews {
  private val glance = GlanceRemoteViews()

  suspend fun render(context: Context, size: WidgetSize, config: WidgetConfig, dpSize: DpSize): RemoteViews {
    val content = WidgetContent.preview(context, size, config)
    return glance.compose(context, dpSize) { WidgetBody(content) }.remoteViews
  }
}

/** Made-up days for previews when there are none yet, dated from today so they always read right. */
internal object Samples {
  private fun swatch(light: LongArray, dark: LongArray) = Shades(
    Swatch(light[0].toInt(), light[1].toInt(), light[2].toInt(), light[3].toInt()),
    Swatch(dark[0].toInt(), dark[1].toInt(), dark[2].toInt(), dark[3].toInt()),
  )

  // tint, ink, strip, onStrip from src/theme/tokens.ts `palette`.
  private val sky = swatch(longArrayOf(0xFFE1ECF2, 0xFF2F5F7A, 0xFF2C6FB8, 0xFFFFFDFA), longArrayOf(0xFF22303A, 0xFFB5D0E1, 0xFF8DBDEB, 0xFF181411))
  private val rose = swatch(longArrayOf(0xFFF4E2E5, 0xFF8E3F4E, 0xFFBD3D6B, 0xFFFFFDFA), longArrayOf(0xFF3A262B, 0xFFE6BCC4, 0xFFEE9DBB, 0xFF181411))
  private val sand = swatch(longArrayOf(0xFFF3EAD8, 0xFF7A5E26, 0xFF8F6514, 0xFFFFFDFA), longArrayOf(0xFF352F22, 0xFFE2CFA6, 0xFFE2C07C, 0xFF181411))
  private val coral = swatch(longArrayOf(0xFFF6E3DB, 0xFF9A4F36, 0xFFC2452D, 0xFFFFFDFA), longArrayOf(0xFF3A2A25, 0xFFE8B9A7, 0xFFF08F76, 0xFF181411))

  fun snapshot(today: Long, stored: Snapshot?): Snapshot =
    Snapshot(
      items = listOf(
        WidgetItem("sample:trip", ItemKind.COUNTDOWN, "Trip to Lisbon", category = "Travel", colours = sky, dates = listOf(today + 12), createdOn = today - 18),
        WidgetItem("sample:together", ItemKind.SINCE, "Together", colours = rose, start = today - 2492),
        WidgetItem("sample:haircut", ItemKind.ACTIVITY, "Haircut", colours = sand, lastDone = today - 24, due = today + 4),
        WidgetItem(
          "sample:birthday",
          ItemKind.COUNTDOWN,
          "Mum's birthday",
          colours = coral,
          dates = listOf(today + 40, today + 405),
          last = today - 325,
          more = true,
          repeat = "every year",
          createdOn = today - 400,
        ),
      ),
      accent = stored?.accent,
      newLink = stored?.newLink,
      proLink = stored?.proLink,
      access = stored?.access ?: WidgetAccess.NONE,
    )
}

/**
 * Shows one widget's preview at this view's size. A picture, not a widget: it takes no
 * taps, so a press goes to whatever holds it. Redraws when its settings or size change.
 */
internal class WidgetPreviewHost(context: Context) : FrameLayout(context) {
  private val scope = MainScope()
  private var job: Job? = null
  private var size = WidgetSize.SMALL
  private var config = WidgetConfig(style = WidgetStyle.DEFAULT_NEW)
  private var drawn: Triple<WidgetSize, WidgetConfig, Pair<Int, Int>>? = null

  fun show(size: WidgetSize, config: WidgetConfig) {
    this.size = size
    this.config = config
    render()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    if (w != oldw || h != oldh) post { render() }
  }

  override fun onInterceptTouchEvent(event: MotionEvent?): Boolean = true

  override fun onTouchEvent(event: MotionEvent?): Boolean = false

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    job?.cancel()
    drawn = null
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    render()
  }

  private fun render() {
    if (width == 0 || height == 0) return
    val key = Triple(size, config, width to height)
    if (key == drawn) return
    val density = resources.displayMetrics.density
    val dpSize = DpSize((width / density).dp, (height / density).dp)
    val size = size
    val config = config
    job?.cancel()
    job = scope.launch {
      val views = runCatching { withContext(Dispatchers.Default) { WidgetPreviews.render(context.applicationContext, size, config, dpSize) } }
        // A newer drawing replaced this one: nothing went wrong.
        .onFailure { if (it is CancellationException) throw it else Log.w(TAG, "Couldn't draw the $size preview", it) }
        .getOrNull() ?: return@launch
      // Inflated with the application's context: an activity's inflater (AppCompat's) swaps in its own
      // ImageView and TextView, which RemoteViews refuses to set images or text on.
      val view: View = runCatching { views.apply(context.applicationContext, this@WidgetPreviewHost) }
        .onFailure { Log.w(TAG, "Couldn't show the $size preview", it) }
        .getOrNull() ?: return@launch
      removeAllViews()
      addView(view, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
      drawn = key
    }
  }

  fun dispose() {
    scope.cancel()
  }

  private companion object {
    const val TAG = "DaysWidgetsPreview"
  }
}

/** The app's side of a preview (WidgetPreview in src/services/widgets): props in, a widget picture out. */
class WidgetPreviewView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true

  private val host = WidgetPreviewHost(context).also { addView(it, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)) }

  internal var size = WidgetSize.SMALL
  internal var config = WidgetConfig(style = WidgetStyle.DEFAULT_NEW)

  internal fun update() = host.show(size, config)
}
