package expo.modules.dayswidgets

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.annotation.DrawableRes
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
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
import androidx.glance.appwidget.lazy.LazyColumn
import androidx.glance.appwidget.lazy.items
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.currentState
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.ContentScale
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxHeight
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.semantics.contentDescription
import androidx.glance.semantics.semantics
import androidx.glance.state.GlanceStateDefinition
import androidx.glance.state.PreferencesGlanceStateDefinition
import androidx.glance.text.FontFamily
import androidx.glance.text.FontStyle
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import androidx.glance.color.ColorProvider as DayNightColorProvider

/** One of the three widgets. Counts are worked out here, from the app's snapshot and today's date. */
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
  /** The design drawn: the one chosen, or the free fallback while Pro is off ([effectiveStyle]). */
  val style: WidgetStyle = config.style,
  /** A preview in a set-up screen: taps do nothing. */
  val preview: Boolean = false,
) {
  companion object {
    fun load(context: Context, appWidgetId: Int, size: WidgetSize): WidgetContent {
      val config = WidgetStore.config(context, appWidgetId)
      val snapshot = WidgetStore.snapshot(context)
      val today = CivilDay.today()
      val words = AndroidWords()
      val slots = snapshot?.let { slotsFor(config, it, today, words, size.max) }.orEmpty()
      val pro = snapshot?.let { hasPro(it.access, System.currentTimeMillis()) } ?: false
      return WidgetContent(size, appWidgetId, config, snapshot, slots, today, words, effectiveStyle(config.style, pro))
    }

    /**
     * How a widget would look with [config]: the chosen design even without Pro (anyone may
     * look), and made-up days when there are none yet, so every design has something to show.
     */
    fun preview(context: Context, size: WidgetSize, config: WidgetConfig): WidgetContent {
      val today = CivilDay.today()
      val words = AndroidWords()
      val stored = WidgetStore.snapshot(context)
      val snapshot = stored?.takeIf { it.items.isNotEmpty() }?.let { s -> if (config.isAutomatic) s else s.withItems(config.keys) } ?: Samples.snapshot(today, stored)
      val slots = slotsFor(config.copy(keys = config.keys.filter { key -> snapshot.items.any { it.key == key } }), snapshot, today, words, size.max)
      return WidgetContent(size, AppWidgetManager.INVALID_APPWIDGET_ID, config, snapshot, slots, today, words, config.style, preview = true)
    }

    /** Only the picked items, so a preview with picks never shows made-up ones. */
    private fun Snapshot.withItems(keys: List<String>): Snapshot {
      val picked = items.filter { it.key in keys }
      return if (picked.isEmpty()) this else Snapshot(picked, accent, newLink, proLink, access)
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

/** The colours one widget uses, for its theme and background. */
internal class Ink(
  /** A rounded shape for the background. */
  @DrawableRes val backgroundShape: Int,
  /** Its colour; null when the shape already has it (see-through, whose transparency a tint would lose). */
  val background: ColorProvider?,
  val text: ColorProvider,
  val secondary: ColorProvider,
  val number: ColorProvider,
  val divider: ColorProvider,
  val danger: ColorProvider,
  val theme: WidgetTheme,
  private val fallbackDot: Shades<Int>,
) {
  /** The colour of an item's line: the danger colour when it's a warning. */
  fun line(view: ItemView): ColorProvider = if (view.urgent) danger else secondary

  fun dot(item: WidgetItem): ColorProvider {
    val colours = item.colours
    return pick(theme, colours?.light?.ink ?: fallbackDot.light, colours?.dark?.ink ?: fallbackDot.dark)
  }

  companion object {
    fun of(content: WidgetContent): Ink {
      val theme = content.config.theme
      val accent = content.snapshot?.accent ?: Paper.accent
      val (light, dark) = Paper.light to Paper.dark
      // The small widget takes on its item's colour; the others use the accent's tint.
      val swatch = (content.slots.singleOrNull() as? Slot.Shown)?.view?.item?.colours?.takeIf { content.size == WidgetSize.SMALL }

      val background = when (content.config.background) {
        WidgetBackground.PAPER -> Shades(light.paper, dark.paper)
        WidgetBackground.COLOUR -> swatch?.let { Shades(it.light.tint, it.dark.tint) } ?: Shades(accent.light.tint, accent.dark.tint)
        WidgetBackground.CLEAR -> null
      }
      // See-through is paper at 65%, from the drawables. Secondary text uses the main text colour
      // on it, to stay readable whatever the wallpaper.
      val clearShape = when (theme) {
        WidgetTheme.SYSTEM -> R.drawable.days_widgets_background_clear
        WidgetTheme.LIGHT -> R.drawable.days_widgets_background_clear_light
        WidgetTheme.DARK -> R.drawable.days_widgets_background_clear_dark
      }
      val number =
        if (content.config.background == WidgetBackground.COLOUR && swatch != null) {
          Shades(swatch.light.ink, swatch.dark.ink)
        } else {
          Shades(accent.light.strong, accent.dark.strong)
        }
      return Ink(
        backgroundShape = if (background == null) clearShape else R.drawable.days_widgets_background,
        background = background?.let { pick(theme, it.light, it.dark) },
        text = pick(theme, light.text, dark.text),
        secondary =
          if (content.config.background == WidgetBackground.CLEAR) {
            pick(theme, light.text, dark.text)
          } else {
            pick(theme, light.secondary, dark.secondary)
          },
        number = pick(theme, number.light, number.dark),
        divider = pick(theme, light.border, dark.border),
        danger = pick(theme, light.danger, dark.danger),
        theme = theme,
        fallbackDot = Shades(accent.light.strong, accent.dark.strong),
      )
    }

    private fun pick(theme: WidgetTheme, light: Int, dark: Int): ColorProvider = themed(theme, light, dark)
  }
}

/** A colour for the widget's theme: both shades when it follows the phone. */
internal fun themed(theme: WidgetTheme, light: Int, dark: Int): ColorProvider =
  when (theme) {
    WidgetTheme.SYSTEM -> DayNightColorProvider(day = Color(light), night = Color(dark))
    WidgetTheme.LIGHT -> ColorProvider(Color(light))
    WidgetTheme.DARK -> ColorProvider(Color(dark))
  }

internal fun textStyle(
  color: ColorProvider,
  size: TextUnit,
  serif: Boolean = false,
  italic: Boolean = false,
  weight: FontWeight = FontWeight.Normal,
) = TextStyle(
  color = color,
  fontSize = size,
  fontWeight = weight,
  fontStyle = if (italic) FontStyle.Italic else FontStyle.Normal,
  fontFamily = if (serif) FontFamily.Serif else null,
)

/** Opens an item (or the app) at its deep link. */
internal fun openLink(context: Context, link: String?): Action {
  val intent =
    if (link != null) {
      // The app's MainActivity is singleTop (plugins/with-single-top.js): reuse the running one, so a
      // link never starts a second copy of the app over whatever screen is open.
      Intent(Intent.ACTION_VIEW, Uri.parse(link))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    } else {
      context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
    }
  return actionStartActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

/** Opens this widget's settings. */
internal fun openSettings(context: Context, appWidgetId: Int): Action =
  actionStartActivity(WidgetConfigActivity.intent(context, appWidgetId))

/** Taps a preview ignores; the real widget's otherwise. */
internal fun GlanceModifier.tap(content: WidgetContent, action: Action): GlanceModifier =
  if (content.preview) this else clickable(action)

@Composable
internal fun WidgetBody(content: WidgetContent) {
  val ink = Ink.of(content)
  Box(
    modifier = GlanceModifier
      .fillMaxSize()
      .appWidgetBackground()
      .cornerRadius(android.R.dimen.system_app_widget_background_radius),
  ) {
    // A rounded shape rather than a plain colour, so older Android versions get round corners too.
    Image(
      provider = ImageProvider(ink.backgroundShape),
      contentDescription = null,
      modifier = GlanceModifier.fillMaxSize(),
      contentScale = ContentScale.FillBounds,
      colorFilter = ink.background?.let(ColorFilter::tint),
    )
    when {
      content.snapshot == null -> Message(
        title = "Days Tracker",
        body = "Open the app once to see your days here.",
        action = openLink(LocalContext.current, null),
        ink = ink,
      )
      content.slots.isEmpty() -> Message(
        title = "Nothing here yet",
        body = "Add a countdown, since day or activity.",
        action = openLink(LocalContext.current, content.snapshot.newLink),
        ink = ink,
      )
      content.style != WidgetStyle.LEGACY -> StyledBody(content, ink)
      else -> when (content.size) {
        WidgetSize.SMALL -> SmallWidget(content, content.slots.first(), ink)
        WidgetSize.MEDIUM -> MediumWidget(content, ink)
        WidgetSize.LARGE -> LargeWidget(content, ink)
      }
    }
  }
}

@Composable
internal fun Message(title: String, body: String, action: Action, ink: Ink) {
  Column(
    modifier = GlanceModifier.fillMaxSize().padding(16.dp).clickable(action),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Text(title, style = textStyle(ink.text, 15.sp, serif = true, weight = FontWeight.Medium), maxLines = 2)
    Spacer(GlanceModifier.height(4.dp))
    Text(body, style = textStyle(ink.secondary, 12.sp), maxLines = 3)
  }
}

internal const val MISSING_TITLE = "No longer here"
internal const val MISSING_BODY = "It was deleted or archived. Tap to choose another."

@Composable
private fun SmallWidget(content: WidgetContent, slot: Slot, ink: Ink) {
  val context = LocalContext.current
  val view = when (slot) {
    is Slot.Missing -> return Message(MISSING_TITLE, MISSING_BODY, openSettings(context, content.appWidgetId), ink)
    is Slot.Shown -> slot.view
  }
  val detailed = content.config.layout == WidgetLayout.DETAILED
  val roomy = LocalSize.current.height >= 140.dp
  val numberSize = if (view.isWord) 26.sp else if (roomy) 44.sp else 36.sp

  Column(
    modifier = GlanceModifier
      .fillMaxSize()
      .padding(16.dp)
      .clickable(openLink(context, view.item.link))
      .semantics { contentDescription = view.summary },
    verticalAlignment = if (detailed) Alignment.Top else Alignment.CenterVertically,
  ) {
    if (detailed) {
      Text(view.item.kind.label.uppercase(), style = textStyle(ink.secondary, 11.sp, weight = FontWeight.Medium), maxLines = 1)
      Spacer(GlanceModifier.defaultWeight())
    }
    Text(view.value, style = textStyle(ink.number, numberSize, serif = true, italic = true, weight = FontWeight.Medium), maxLines = 1)
    if (view.unit.isNotEmpty()) Text(view.unit, style = textStyle(ink.secondary, 12.sp), maxLines = 1)
    Spacer(GlanceModifier.height(6.dp))
    Text(view.item.title, style = textStyle(ink.text, 15.sp, serif = true, weight = FontWeight.Medium), maxLines = if (detailed) 2 else 1)
    if (detailed) Text(view.line, style = textStyle(ink.line(view), 12.sp), maxLines = 1)
  }
}

@Composable
private fun MediumWidget(content: WidgetContent, ink: Ink) {
  // Three columns need the full four-cell width; fewer fit when it's been made narrower.
  val columns = if (LocalSize.current.width < 220.dp) 2 else 3
  val slots = content.slots.take(columns)
  when {
    slots.size == 1 -> MediumSingle(content, slots.first(), ink)
    content.config.layout == WidgetLayout.COMPACT -> Column(
      modifier = GlanceModifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 10.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      slots.forEach { slot -> CompactRow(content, slot, ink, GlanceModifier.fillMaxWidth().defaultWeight()) }
    }
    else -> Row(modifier = GlanceModifier.fillMaxSize().padding(12.dp)) {
      slots.forEachIndexed { index, slot ->
        if (index > 0) Spacer(GlanceModifier.width(8.dp))
        MediumColumn(content, slot, ink, GlanceModifier.defaultWeight().fillMaxHeight())
      }
    }
  }
}

@Composable
private fun MediumSingle(content: WidgetContent, slot: Slot, ink: Ink) {
  val context = LocalContext.current
  val view = when (slot) {
    is Slot.Missing -> return Message(MISSING_TITLE, MISSING_BODY, openSettings(context, content.appWidgetId), ink)
    is Slot.Shown -> slot.view
  }
  Row(
    modifier = GlanceModifier
      .fillMaxSize()
      .padding(horizontal = 20.dp, vertical = 16.dp)
      .clickable(openLink(context, view.item.link))
      .semantics { contentDescription = view.summary },
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Column(modifier = GlanceModifier.defaultWeight()) {
      Text(view.value, style = textStyle(ink.number, if (view.isWord) 28.sp else 44.sp, serif = true, italic = true, weight = FontWeight.Medium), maxLines = 1)
      if (view.unit.isNotEmpty()) Text(view.unit, style = textStyle(ink.secondary, 12.sp), maxLines = 1)
    }
    Spacer(GlanceModifier.width(12.dp))
    Column(modifier = GlanceModifier.defaultWeight()) {
      Text(view.item.title, style = textStyle(ink.text, 16.sp, serif = true, weight = FontWeight.Medium), maxLines = 2)
      if (content.config.layout == WidgetLayout.DETAILED) Text(view.line, style = textStyle(ink.line(view), 12.sp), maxLines = 2)
    }
  }
}

@Composable
private fun MediumColumn(content: WidgetContent, slot: Slot, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  when (slot) {
    // Titles at the top, counts along the bottom: the counts line up even when a title takes two lines.
    is Slot.Missing -> Column(modifier = modifier.padding(4.dp).clickable(openSettings(context, content.appWidgetId))) {
      Text(MISSING_TITLE, style = textStyle(ink.secondary, 13.sp, serif = true), maxLines = 2)
      Spacer(GlanceModifier.defaultWeight())
      Text("–", style = textStyle(ink.secondary, 26.sp, serif = true, italic = true), maxLines = 1)
      Text(" ", style = textStyle(ink.secondary, 11.sp), maxLines = 1)
    }
    is Slot.Shown -> {
      val view = slot.view
      Column(
        modifier = modifier
          .padding(4.dp)
          .clickable(openLink(context, view.item.link))
          .semantics { contentDescription = view.summary },
      ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
          Dot(ink.dot(view.item))
          Spacer(GlanceModifier.width(6.dp))
          Text(view.item.kind.label.uppercase(), style = textStyle(ink.secondary, 10.sp, weight = FontWeight.Medium), maxLines = 1)
        }
        Spacer(GlanceModifier.height(4.dp))
        Text(view.item.title, style = textStyle(ink.text, 13.sp, serif = true, weight = FontWeight.Medium), maxLines = 2)
        Spacer(GlanceModifier.defaultWeight())
        Text(view.value, style = textStyle(ink.number, if (view.isWord) 20.sp else 26.sp, serif = true, italic = true, weight = FontWeight.Medium), maxLines = 1)
        Text(view.unit.ifEmpty { " " }, style = textStyle(ink.secondary, 11.sp), maxLines = 1)
      }
    }
  }
}

/** One line: title on the left, the count on the right. */
@Composable
private fun CompactRow(content: WidgetContent, slot: Slot, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  when (slot) {
    is Slot.Missing -> Row(modifier = modifier.clickable(openSettings(context, content.appWidgetId)), verticalAlignment = Alignment.CenterVertically) {
      Text(MISSING_TITLE, style = textStyle(ink.secondary, 14.sp, serif = true), maxLines = 1, modifier = GlanceModifier.defaultWeight())
    }
    is Slot.Shown -> {
      val view = slot.view
      Row(
        modifier = modifier.clickable(openLink(context, view.item.link)).semantics { contentDescription = view.summary },
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Dot(ink.dot(view.item))
        Spacer(GlanceModifier.width(10.dp))
        Text(view.item.title, style = textStyle(ink.text, 14.sp, serif = true, weight = FontWeight.Medium), maxLines = 1, modifier = GlanceModifier.defaultWeight())
        Spacer(GlanceModifier.width(8.dp))
        Text(view.value, style = textStyle(ink.number, 17.sp, serif = true, italic = true, weight = FontWeight.Medium), maxLines = 1)
        if (view.unit.isNotEmpty()) {
          Spacer(GlanceModifier.width(4.dp))
          Text(view.unit, style = textStyle(ink.secondary, 11.sp), maxLines = 1)
        }
      }
    }
  }
}

@Composable
private fun LargeWidget(content: WidgetContent, ink: Ink) {
  val context = LocalContext.current
  val detailed = content.config.layout == WidgetLayout.DETAILED
  Column(modifier = GlanceModifier.fillMaxSize().padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 6.dp)) {
    Row(
      modifier = GlanceModifier.fillMaxWidth().padding(bottom = 4.dp).clickable(openLink(context, null)),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Text(
        if (content.config.isAutomatic) "Coming up" else "Your days",
        style = textStyle(ink.text, 15.sp, serif = true, weight = FontWeight.Medium),
        maxLines = 1,
        modifier = GlanceModifier.defaultWeight(),
      )
      Text(content.words.shortDate(content.today), style = textStyle(ink.secondary, 12.sp), maxLines = 1)
    }
    WidgetRows(content) { slot ->
      Column(modifier = GlanceModifier.fillMaxWidth()) {
        if (detailed) {
          DetailedRow(content, slot, ink)
        } else {
          CompactRow(content, slot, ink, GlanceModifier.fillMaxWidth().padding(vertical = 8.dp))
        }
        Box(modifier = GlanceModifier.fillMaxWidth().height(1.dp).background(ink.divider)) {}
      }
    }
  }
}

/** Rows that fill a large widget, at most: a large widget is about 300 dp tall. */
private const val PREVIEW_ROWS = 6

/**
 * A large widget's rows. On a home screen, a list that scrolls. In a preview, the rows that fit in a
 * plain column: a list's rows come from the home screen's list host, which a preview doesn't have.
 */
@Composable
internal fun WidgetRows(content: WidgetContent, row: @Composable (Slot) -> Unit) {
  if (content.preview) {
    Column(modifier = GlanceModifier.fillMaxSize()) {
      content.slots.take(PREVIEW_ROWS).forEach { slot -> row(slot) }
    }
  } else {
    LazyColumn(modifier = GlanceModifier.fillMaxSize()) {
      items(content.slots) { slot -> row(slot) }
    }
  }
}

@Composable
private fun DetailedRow(content: WidgetContent, slot: Slot, ink: Ink) {
  val context = LocalContext.current
  val modifier = GlanceModifier.fillMaxWidth().padding(vertical = 8.dp)
  when (slot) {
    is Slot.Missing -> Column(modifier = modifier.clickable(openSettings(context, content.appWidgetId))) {
      Text(MISSING_TITLE, style = textStyle(ink.secondary, 15.sp, serif = true), maxLines = 1)
      Text(MISSING_BODY, style = textStyle(ink.secondary, 12.sp), maxLines = 1)
    }
    is Slot.Shown -> {
      val view = slot.view
      Row(
        modifier = modifier.clickable(openLink(context, view.item.link)).semantics { contentDescription = view.summary },
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Dot(ink.dot(view.item))
        Spacer(GlanceModifier.width(10.dp))
        Column(modifier = GlanceModifier.defaultWeight()) {
          Text(view.item.title, style = textStyle(ink.text, 15.sp, serif = true, weight = FontWeight.Medium), maxLines = 1)
          Text(view.line, style = textStyle(ink.line(view), 12.sp), maxLines = 1)
        }
        Spacer(GlanceModifier.width(8.dp))
        Column(horizontalAlignment = Alignment.End) {
          Text(view.value, style = textStyle(ink.number, if (view.isWord) 17.sp else 22.sp, serif = true, italic = true, weight = FontWeight.Medium), maxLines = 1)
          if (view.unit.isNotEmpty()) Text(view.unit, style = textStyle(ink.secondary, 11.sp), maxLines = 1)
        }
      }
    }
  }
}

@Composable
internal fun Dot(colour: ColorProvider) {
  Image(
    provider = ImageProvider(R.drawable.days_widgets_dot),
    contentDescription = null,
    modifier = GlanceModifier.size(10.dp),
    colorFilter = ColorFilter.tint(colour),
  )
}
