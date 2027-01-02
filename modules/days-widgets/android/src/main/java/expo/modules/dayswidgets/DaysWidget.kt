package expo.modules.dayswidgets

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalContext
import androidx.glance.LocalSize
import androidx.glance.action.Action
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.appWidgetBackground
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.currentState
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.ContentScale
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.semantics.contentDescription
import androidx.glance.semantics.semantics
import androidx.glance.state.GlanceStateDefinition
import androidx.glance.state.PreferencesGlanceStateDefinition

/**
 * One of the three widgets: the poster (any of the studio's designs, any size), the
 * journey bar and the Coming up list. Each is a picture drawn here (PosterArt.kt and
 * friends), so the designs keep their fonts, gradients and photos; counts are worked
 * out from the app's snapshot and today's date.
 */
abstract class DaysWidget internal constructor(private val size: WidgetSize) : GlanceAppWidget() {
  override val sizeMode: SizeMode = SizeMode.Exact

  override val stateDefinition: GlanceStateDefinition<*> = PreferencesGlanceStateDefinition

  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val appWidgetId = GlanceAppWidgetManager(context).getAppWidgetId(id)
    provideContent {
      // Read so that each refresh (new data, a new day) recomposes, and the lines below run again.
      currentState(WidgetUpdater.REVISION)
      WidgetBody(WidgetContent.load(context, appWidgetId, size))
    }
  }
}

class SmallDaysWidget : DaysWidget(WidgetSize.SMALL)

class MediumDaysWidget : DaysWidget(WidgetSize.MEDIUM)

class LargeDaysWidget : DaysWidget(WidgetSize.LARGE)

abstract class DaysWidgetReceiver internal constructor(private val size: WidgetSize) : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = size.widget()

  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    super.onUpdate(context, appWidgetManager, appWidgetIds)
    NewDayAlarm.schedule(context)
  }

  override fun onDeleted(context: Context, appWidgetIds: IntArray) {
    super.onDeleted(context, appWidgetIds)
    WidgetStore.forget(context, appWidgetIds)
  }

  override fun onDisabled(context: Context) {
    super.onDisabled(context)
    if (WidgetSize.entries.all { WidgetUpdater.placedCount(context, it) == 0 }) NewDayAlarm.cancel(context)
  }
}

class SmallWidgetReceiver : DaysWidgetReceiver(WidgetSize.SMALL)

class MediumWidgetReceiver : DaysWidgetReceiver(WidgetSize.MEDIUM)

class LargeWidgetReceiver : DaysWidgetReceiver(WidgetSize.LARGE)

/** Everything one widget needs to draw itself. */
internal class WidgetContent(
  val size: WidgetSize,
  val appWidgetId: Int,
  val config: WidgetConfig,
  /** Null until the app has written its first snapshot. */
  val snapshot: Snapshot?,
  val slots: List<Slot>,
  val today: Long,
  val words: Words,
) {
  /** The look, as far as Pro allows. */
  val style: WidgetStyle get() = config.style.shown(snapshot?.pro == true)

  companion object {
    fun load(context: Context, appWidgetId: Int, size: WidgetSize): WidgetContent {
      // A widget the studio hasn't saved for yet (say, one just added) starts from the last design.
      val config = if (WidgetStore.hasConfig(context, appWidgetId)) WidgetStore.config(context, appWidgetId) else WidgetStore.lastDesign(context) ?: WidgetConfig()
      val snapshot = WidgetStore.snapshot(context)
      val today = CivilDay.today()
      val words = AndroidWords()
      val slots = snapshot?.let { slotsFor(config, it, today, words, size.max) }.orEmpty()
      return WidgetContent(size, appWidgetId, config, snapshot, slots, today, words)
    }
  }
}

/** The drawing for a poster or journey widget showing [view]. */
internal fun sceneFor(context: Context, view: ItemView, style: WidgetStyle, today: Long, words: Words, photoSide: Int = 900): Scene {
  val poster = poster(view, style.template, today, words)
  val photo = if (style.template.usesPhoto) Photos.load(style.photo ?: view.item.photo, photoSide) else null
  return Scene(StudioFonts.get(context), poster, style, photo)
}

/** Draws [size]'s single-item design for [scene] into a [w] × [h] dp canvas. */
internal fun drawSingle(canvas: Canvas, size: WidgetSize, scene: Scene, w: Float, h: Float) {
  if (size == WidgetSize.MEDIUM) JourneyArt.draw(canvas, scene, w, h) else PosterArt.draw(canvas, scene, w, h)
}

/** The size a new widget starts at, in dp, as its picker preview is drawn. */
internal fun WidgetSize.startSize(): Pair<Float, Float> = when (this) {
  WidgetSize.SMALL -> 176f to 176f
  WidgetSize.MEDIUM -> 368f to 80f
  WidgetSize.LARGE -> 368f to 176f
}

/**
 * The picture of a new widget with [config], for the home screen's Add to home screen
 * dialog; null (the dialog then shows the usual preview) before the app's first snapshot.
 * Kept small, as it travels to the home screen in one message.
 */
internal fun pinPreview(context: Context, size: WidgetSize, config: WidgetConfig): Bitmap? {
  val snapshot = WidgetStore.snapshot(context) ?: return null
  val today = CivilDay.today()
  val words = AndroidWords()
  val slots = slotsFor(config, snapshot, today, words, size.max)
  val (w, h) = size.startSize()
  val radius = WidgetPictures.cornerRadius(context)
  val cap = 90_000f
  if (size == WidgetSize.LARGE) {
    val fonts = StudioFonts.get(context)
    val rows = slots.take(ListLayout.rows(h)).map { slot ->
      when (slot) {
        is Slot.Missing -> null
        is Slot.Shown -> poster(slot.view, Template.TEAROFF, today, words) to itemColour(slot.view.item, false, Paper.accent.light.strong)
      }
    }
    if (rows.isEmpty()) return null
    val header = if (config.isAutomatic) "Coming up" else "Your days"
    return WidgetPictures.render(context, w, h, radius, cap) { cw, ch -> ListArt.draw(this, fonts, rows, config.theme == WidgetTheme.DARK, header, cw, ch) }
  }
  val view = (slots.firstOrNull() as? Slot.Shown)?.view ?: return null
  val scene = sceneFor(context, view, config.style.shown(snapshot.pro), today, words, 600)
  return WidgetPictures.render(context, w, h, radius, cap) { cw, ch -> drawSingle(this, size, scene, cw, ch) }
}

/** An item's colour for the list's page icon. */
internal fun itemColour(item: WidgetItem, dark: Boolean, fallback: Int): Int =
  item.colours?.let { if (dark) it.dark.ink else it.light.ink } ?: fallback

/** Opens an item (or the app) at its deep link. */
private fun openLink(context: Context, link: String?): Action {
  val intent =
    if (link != null) {
      Intent(Intent.ACTION_VIEW, Uri.parse(link)).setPackage(context.packageName)
    } else {
      context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
    }
  return actionStartActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

/** Opens this widget's studio. */
private fun openStudio(context: Context, appWidgetId: Int): Action =
  actionStartActivity(WidgetConfigActivity.intent(context, appWidgetId))

private const val MISSING_TITLE = "No longer here"
private const val MISSING_BODY = "It was deleted or archived. Tap to choose another."

@Composable
private fun WidgetBody(content: WidgetContent) {
  val context = LocalContext.current
  val size = LocalSize.current
  val w = size.width.value.coerceAtLeast(40f)
  val h = size.height.value.coerceAtLeast(40f)
  val radius = WidgetPictures.cornerRadius(context)
  val fonts = StudioFonts.get(context)

  Box(
    modifier = GlanceModifier
      .fillMaxSize()
      .appWidgetBackground()
      .cornerRadius(android.R.dimen.system_app_widget_background_radius),
  ) {
    fun message(title: String, body: String) = WidgetPictures.render(context, w, h, radius) { cw, ch -> MessageArt.draw(this, fonts, title, body, cw, ch) }
    val snapshot = content.snapshot
    when {
      snapshot == null -> Picture(message("Days Tracker", "Open the app once to see your days here."), "Days Tracker. Open the app once to see your days here.", openLink(context, null))
      content.slots.isEmpty() -> Picture(message("Nothing here yet", "Add a countdown, since day or activity."), "Nothing here yet. Add a countdown, since day or activity.", openLink(context, snapshot.newLink))
      content.size == WidgetSize.LARGE -> ComingUp(content, w, h, radius, fonts)
      else -> when (val slot = content.slots.first()) {
        is Slot.Missing -> Picture(message(MISSING_TITLE, MISSING_BODY), "$MISSING_TITLE. $MISSING_BODY", openStudio(context, content.appWidgetId))
        is Slot.Shown -> {
          val density = context.resources.displayMetrics.density
          val scene = sceneFor(context, slot.view, content.style, content.today, content.words, (maxOf(w, h) * density).toInt().coerceIn(200, 1200))
          val bitmap = WidgetPictures.render(context, w, h, radius) { cw, ch -> drawSingle(this, content.size, scene, cw, ch) }
          Picture(bitmap, scene.poster.summary, openLink(context, slot.view.item.link))
        }
      }
    }
  }
}

@Composable
private fun Picture(bitmap: Bitmap, description: String, action: Action) {
  Image(
    provider = ImageProvider(bitmap),
    contentDescription = description,
    contentScale = ContentScale.FillBounds,
    modifier = GlanceModifier.fillMaxSize().clickable(action),
  )
}

/** The list as one picture, with a tappable band over each row. */
@Composable
private fun ComingUp(content: WidgetContent, w: Float, h: Float, radius: Float, fonts: StudioFonts) {
  val context = LocalContext.current
  val dark = when (content.config.theme) {
    WidgetTheme.DARK -> true
    WidgetTheme.LIGHT -> false
    WidgetTheme.SYSTEM -> (context.resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES
  }
  val accent = content.snapshot?.accent ?: Paper.accent
  val fallback = if (dark) accent.dark.strong else accent.light.strong
  val slots = content.slots.take(ListLayout.rows(h))
  val rows = slots.map { slot ->
    when (slot) {
      is Slot.Missing -> null
      is Slot.Shown -> poster(slot.view, Template.TEAROFF, content.today, content.words) to itemColour(slot.view.item, dark, fallback)
    }
  }
  val header = if (content.config.isAutomatic) "Coming up" else "Your days"
  val bitmap = WidgetPictures.render(context, w, h, radius) { cw, ch -> ListArt.draw(this, fonts, rows, dark, header, cw, ch) }
  Box(modifier = GlanceModifier.fillMaxSize()) {
    Image(
      provider = ImageProvider(bitmap),
      contentDescription = null,
      contentScale = ContentScale.FillBounds,
      modifier = GlanceModifier.fillMaxSize(),
    )
    Column(modifier = GlanceModifier.fillMaxSize()) {
      Box(
        modifier = GlanceModifier.fillMaxWidth().height((ListLayout.PAD_TOP + ListLayout.HEADER + ListLayout.GAP / 2f).dp).clickable(openLink(context, null)).semantics { contentDescription = "$header, Days Tracker" },
      ) {}
      slots.forEach { slot ->
        val action: Action
        val description: String
        when (slot) {
          is Slot.Missing -> {
            action = openStudio(context, content.appWidgetId)
            description = "$MISSING_TITLE. $MISSING_BODY"
          }
          is Slot.Shown -> {
            action = openLink(context, slot.view.item.link)
            description = slot.view.summary
          }
        }
        Box(modifier = GlanceModifier.fillMaxWidth().height((ListLayout.ROW + ListLayout.GAP).dp).clickable(action).semantics { contentDescription = description }) {}
      }
    }
  }
}

/** The app's colours (src/theme/tokens.ts), as ARGB. */
internal object Paper {
  class Colours(val paper: Int, val surface: Int, val text: Int, val secondary: Int, val border: Int, val danger: Int)

  val light = Colours(
    paper = 0xFFF4EEE5.toInt(),
    surface = 0xFFFFFCF7.toInt(),
    text = 0xFF2B2521.toInt(),
    secondary = 0xFF6B6158.toInt(),
    border = 0xFFE5DCCF.toInt(),
    danger = 0xFFB3261E.toInt(),
  )
  val dark = Colours(
    paper = 0xFF181411.toInt(),
    surface = 0xFF231E1A.toInt(),
    text = 0xFFF4EDE3.toInt(),
    secondary = 0xFFB3A89C.toInt(),
    border = 0xFF3A322C.toInt(),
    danger = 0xFFF2B8B5.toInt(),
  )

  /** Terracotta, the default accent. */
  val accent = Shades(
    light = AccentColours(strong = 0xFFA24C31.toInt(), tint = 0xFFF6E2D8.toInt(), onStrong = 0xFFFFFFFF.toInt()),
    dark = AccentColours(strong = 0xFFEC9F7F.toInt(), tint = 0xFF3B2720.toInt(), onStrong = 0xFF181411.toInt()),
  )
}
