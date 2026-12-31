package expo.modules.dayswidgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalContext
import androidx.glance.LocalSize
import androidx.glance.appwidget.cornerRadius
import androidx.glance.background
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
import androidx.glance.text.FontFamily
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextAlign
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/*
 * The eight Widget Studio designs (docs/PRD-2.0.md §7.2). Each has a hero, for a widget
 * showing one item at any size, and a row, for the medium widget's stack and the large
 * widget's list. The original look (WidgetStyle.LEGACY) stays in DaysWidget.kt, untouched.
 *
 * Glance allows at most ten children in a box, row or column, and draws only boxes, text
 * and images; the ring, the dot grid and the ticket's stripe are small bitmaps (Drawings.kt).
 */

/** The phone's condensed sans, the nearest to the app's Bricolage numbers that a home screen can show. */
private val CONDENSED = FontFamily("sans-serif-condensed")
private val THIN = FontFamily("sans-serif-light")
private val MONO = FontFamily.Monospace

/** The app's `inverse` (src/theme/tokens.ts): the binder rings. */
private val RINGS = Shades(0xFF1C1B22.toInt(), 0xFFF4EDE3.toInt())

/** An overdue page's strip: the app's `danger` and the text on it. */
private val DANGER_STRIP = Shades(0xFFB3261E.toInt(), 0xFFF2B8B5.toInt())
private val ON_DANGER = Shades(0xFFFFFFFF.toInt(), 0xFF181411.toInt())

/** Retro Flip: charcoal tiles with cream digits and a dark seam. */
private val TILE = Shades(0xFF2B2521.toInt(), 0xFF3A322C.toInt())
private val TILE_TEXT = Shades(0xFFF4EEE5.toInt(), 0xFFF4EDE3.toInt())
private val SEAM = Shades(0x80000000.toInt(), 0xA0000000.toInt())

/** Digital LCD: a reflective screen by day, a lit one by night. */
private val LCD_BODY = Shades(0xFF2C3226.toInt(), 0xFF0F130C.toInt())
private val LCD_SCREEN = Shades(0xFFB4C29A.toInt(), 0xFF1A2414.toInt())
private val LCD_SEGMENT = Shades(0xFF1C2612.toInt(), 0xFFB8F05C.toInt())
private val LCD_GHOST = Shades(0x1F1C2612, 0x26B8F05C)
private val LCD_LABEL = Shades(0xB31C2612.toInt(), 0xB3B8F05C.toInt())

/** One item's colours (its swatch, or the accent without one), in the widget's theme. */
private class Tones(content: WidgetContent, item: WidgetItem) {
  private val theme = content.config.theme
  private val accent = content.snapshot?.accent ?: Paper.accent
  private val light = item.colours?.light
  private val dark = item.colours?.dark

  val tint = themed(theme, light?.tint ?: accent.light.tint, dark?.tint ?: accent.dark.tint)
  val ink = themed(theme, light?.ink ?: accent.light.strong, dark?.ink ?: accent.dark.strong)
  val strip = themed(theme, light?.strip ?: accent.light.strong, dark?.strip ?: accent.dark.strong)
  val onStrip = themed(theme, light?.onStrip ?: accent.light.onStrong, dark?.onStrip ?: accent.dark.onStrong)

  fun of(shades: Shades<Int>) = themed(theme, shades.light, shades.dark)
}

private fun themed(content: WidgetContent, shades: Shades<Int>) = themed(content.config.theme, shades.light, shades.dark)

/** A size in dp that ignores the phone's font size: for numbers fitted to a shape, which must not overflow it. */
private fun fitted(context: Context, dp: Float): TextUnit = (dp / context.resources.configuration.fontScale).sp

/** Roughly how wide [text] is at 1 dp, for fitting numbers. Condensed digits are narrow; letters wider. */
private fun widthOf(text: String, mono: Boolean = false): Float =
  if (mono) text.length * 0.62f else text.sumOf { (if (it.isDigit()) 0.5 else if (it == ',' || it == '.' || it == ' ') 0.25 else 0.58) }.toFloat()

/** The largest size, up to [max] dp, at which [text] fits [width] dp. */
private fun fit(text: String, width: Float, max: Float, mono: Boolean = false): Float = min(max, width / widthOf(text, mono).coerceAtLeast(0.5f))

/** Under the title in a row: the unit and the date line, or just one of them when compact. */
private fun rowLine(view: ItemView, detailed: Boolean): String =
  when {
    !detailed -> view.unit.ifEmpty { view.line }
    view.unit.isEmpty() -> view.line
    else -> "${view.unit} · ${view.line}"
  }

/** 'days left' as 'left', for a unit squeezed under a number. */
private fun shortUnit(unit: String): String = unit.removePrefix("days ").removePrefix("day ").ifEmpty { unit }

private fun kindLine(item: WidgetItem): String = listOfNotNull(item.category, item.kind.label).joinToString(" · ").uppercase()

/** How many of [cells] a [progress] fills: none only at 0, all only at 1. */
internal fun filledCells(progress: Double, cells: Int): Int =
  when {
    progress <= 0.0 -> 0
    progress >= 1.0 -> cells
    else -> (progress * cells).roundToInt().coerceIn(1, cells - 1)
  }

/** What Journey says under its grid: how far along, or the item's own line when there's no honest number. */
private fun journeyLegend(view: ItemView, progress: Double?): String =
  if (progress == null || view.urgent) view.line else "${(progress * 100).roundToInt()}% of the way"

@Composable
internal fun StyledBody(content: WidgetContent, ink: Ink) {
  val slots = if (content.size == WidgetSize.MEDIUM) content.slots.take(3) else content.slots
  if (slots.size == 1) return Hero(content, slots.first(), ink)
  if (content.style == WidgetStyle.DIGITAL_LCD) {
    // The whole widget is the device; each row is a little screen on it.
    Image(
      provider = ImageProvider(R.drawable.days_widgets_background),
      contentDescription = null,
      modifier = GlanceModifier.fillMaxSize(),
      contentScale = ContentScale.FillBounds,
      colorFilter = ColorFilter.tint(themed(content, LCD_BODY)),
    )
  }
  if (content.size == WidgetSize.LARGE) return StyledList(content, ink)
  Column(
    modifier = GlanceModifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 8.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    slots.forEach { slot -> StyledRow(content, slot, ink, GlanceModifier.fillMaxWidth().defaultWeight()) }
  }
}

@Composable
private fun StyledList(content: WidgetContent, ink: Ink) {
  val context = LocalContext.current
  val lcd = content.style == WidgetStyle.DIGITAL_LCD
  val header = if (lcd) themed(content, LCD_SCREEN) else ink.text
  Column(modifier = GlanceModifier.fillMaxSize().padding(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 4.dp)) {
    Row(
      modifier = GlanceModifier.fillMaxWidth().padding(bottom = 4.dp).tap(content, openLink(context, null)),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Text(
        if (content.config.isAutomatic) "Coming up" else "Your days",
        style = TextStyle(color = header, fontSize = 15.sp, fontWeight = FontWeight.Medium, fontFamily = if (lcd) MONO else null),
        maxLines = 1,
        modifier = GlanceModifier.defaultWeight(),
      )
      Text(
        content.words.shortDate(content.today),
        style = TextStyle(color = if (lcd) header else ink.secondary, fontSize = 12.sp, fontFamily = if (lcd) MONO else null),
        maxLines = 1,
      )
    }
    WidgetRows(content) { slot ->
      Column(modifier = GlanceModifier.fillMaxWidth()) {
        StyledRow(content, slot, ink, GlanceModifier.fillMaxWidth().padding(vertical = 5.dp))
        if (content.style == WidgetStyle.MINIMAL) Box(modifier = GlanceModifier.fillMaxWidth().height(1.dp).background(ink.divider)) {}
      }
    }
  }
}

@Composable
private fun Hero(content: WidgetContent, slot: Slot, ink: Ink) {
  val context = LocalContext.current
  val view = when (slot) {
    is Slot.Missing -> return Message(MISSING_TITLE, MISSING_BODY, openSettings(context, content.appWidgetId), ink)
    is Slot.Shown -> slot.view
  }
  val modifier = GlanceModifier
    .fillMaxSize()
    .tap(content, openLink(context, view.item.link))
    .semantics { contentDescription = view.summary }
  when (content.style) {
    WidgetStyle.MINIMAL -> MinimalHero(content, view, ink, modifier)
    WidgetStyle.RETRO_FLIP -> FlipHero(content, view, ink, modifier)
    WidgetStyle.ORBIT -> OrbitHero(content, view, ink, modifier)
    WidgetStyle.MEMORIES -> MemoriesHero(content, view, ink, modifier)
    WidgetStyle.TICKET -> TicketHero(content, view, ink, modifier)
    WidgetStyle.DIGITAL_LCD -> LcdHero(content, view, modifier)
    WidgetStyle.JOURNEY -> JourneyHero(content, view, ink, modifier)
    else -> ClassicHero(content, view, ink, modifier)
  }
}

@Composable
private fun StyledRow(content: WidgetContent, slot: Slot, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  when (slot) {
    is Slot.Missing -> Row(modifier = modifier.tap(content, openSettings(context, content.appWidgetId)), verticalAlignment = Alignment.CenterVertically) {
      val colour = if (content.style == WidgetStyle.DIGITAL_LCD) themed(content, LCD_SCREEN) else ink.secondary
      Text(MISSING_TITLE, style = textStyle(colour, 14.sp), maxLines = 1)
    }
    is Slot.Shown -> {
      val view = slot.view
      val row = modifier.tap(content, openLink(context, view.item.link)).semantics { contentDescription = view.summary }
      when (content.style) {
        WidgetStyle.MINIMAL -> MinimalRow(content, view, ink, row)
        WidgetStyle.RETRO_FLIP -> FlipRow(content, view, ink, row)
        WidgetStyle.ORBIT -> OrbitRow(content, view, ink, row)
        WidgetStyle.MEMORIES -> MemoriesRow(content, view, ink, row)
        WidgetStyle.TICKET -> TicketRow(content, view, ink, row)
        WidgetStyle.DIGITAL_LCD -> LcdRow(content, view, row)
        WidgetStyle.JOURNEY -> JourneyRow(content, view, ink, row)
        else -> ClassicRow(content, view, ink, row)
      }
    }
  }
}

/** Title and line, side by side with a design's own mark. */
@Composable
private fun TitleBlock(view: ItemView, ink: Ink, detailed: Boolean, modifier: GlanceModifier, title: ColorProvider = ink.text, line: ColorProvider = ink.line(view)) {
  Column(modifier = modifier) {
    Text(view.item.title, style = textStyle(title, 14.sp, weight = FontWeight.Medium), maxLines = 1)
    Text(rowLine(view, detailed), style = textStyle(line, 12.sp), maxLines = 1)
  }
}

/** The number and its unit at the end of a row. */
@Composable
private fun RowCount(view: ItemView, number: ColorProvider, unit: ColorProvider, family: FontFamily? = CONDENSED) {
  Column(horizontalAlignment = Alignment.End) {
    Text(view.value, style = TextStyle(color = number, fontSize = if (view.isWord) 15.sp else 19.sp, fontWeight = FontWeight.Bold, fontFamily = family), maxLines = 1)
    if (view.unit.isNotEmpty()) Text(shortUnit(view.unit), style = TextStyle(color = unit, fontSize = 10.sp, fontFamily = family), maxLines = 1)
  }
}

// Calendar Classic: the app's own page, with its strip and rings.

@Composable
private fun ClassicHero(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  val size = LocalSize.current
  val tones = Tones(content, view.item)
  val detailed = content.config.layout == WidgetLayout.DETAILED
  val big = size.height >= 200.dp
  val stripHeight = if (big) 44.dp else if (size.height < 140.dp) 32.dp else 38.dp
  val body = size.height.value - stripHeight.value - 16
  val numberDp = fit(view.value, size.width.value - 28, (body * 0.5f).coerceIn(24f, 84f))
  Box(modifier = modifier) {
    Column(modifier = GlanceModifier.fillMaxSize()) {
      Box(
        modifier = GlanceModifier
          .fillMaxWidth()
          .height(stripHeight)
          .background(
            ImageProvider(R.drawable.days_widgets_strip),
            colorFilter = ColorFilter.tint(if (view.urgent) tones.of(DANGER_STRIP) else tones.strip),
          ),
        contentAlignment = Alignment.BottomStart,
      ) {
        Text(
          view.line,
          style = textStyle(if (view.urgent) tones.of(ON_DANGER) else tones.onStrip, 12.sp, weight = FontWeight.Medium),
          maxLines = 1,
          modifier = GlanceModifier.padding(start = 14.dp, end = 14.dp, bottom = 7.dp),
        )
      }
      Column(
        modifier = GlanceModifier.fillMaxWidth().defaultWeight().padding(horizontal = 14.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text(view.value, style = TextStyle(color = tones.ink, fontSize = fitted(context, numberDp), fontWeight = FontWeight.Bold, fontFamily = CONDENSED), maxLines = 1)
        if (view.unit.isNotEmpty()) Text(view.unit, style = textStyle(ink.secondary, 12.sp), maxLines = 1)
        Spacer(GlanceModifier.height(3.dp))
        Text(view.item.title, style = textStyle(ink.text, if (big) 16.sp else 14.sp, weight = FontWeight.Medium), maxLines = if (detailed) 2 else 1)
      }
    }
    Rings(tones, big)
  }
}

/** The two binder rings at the top of a page, a quarter in from each side. */
@Composable
private fun Rings(tones: Tones, big: Boolean) {
  val ring = GlanceModifier.width(if (big) 7.dp else 5.dp).height(if (big) 22.dp else 16.dp)
  Row(modifier = GlanceModifier.fillMaxWidth()) {
    Spacer(GlanceModifier.defaultWeight())
    Image(ImageProvider(R.drawable.days_widgets_pill), null, ring, ContentScale.FillBounds, ColorFilter.tint(tones.of(RINGS)))
    Spacer(GlanceModifier.defaultWeight())
    Spacer(GlanceModifier.defaultWeight())
    Image(ImageProvider(R.drawable.days_widgets_pill), null, ring, ContentScale.FillBounds, ColorFilter.tint(tones.of(RINGS)))
    Spacer(GlanceModifier.defaultWeight())
  }
}

@Composable
private fun ClassicRow(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  val tones = Tones(content, view.item)
  Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
    // A little page with the number on it.
    Column(modifier = GlanceModifier.width(48.dp).height(44.dp)) {
      Box(
        modifier = GlanceModifier
          .fillMaxWidth()
          .height(11.dp)
          .background(ImageProvider(R.drawable.days_widgets_tab_top), colorFilter = ColorFilter.tint(if (view.urgent) tones.of(DANGER_STRIP) else tones.strip)),
      ) {}
      Box(
        modifier = GlanceModifier
          .fillMaxWidth()
          .defaultWeight()
          .background(ImageProvider(R.drawable.days_widgets_tab_bottom), colorFilter = ColorFilter.tint(tones.tint)),
        contentAlignment = Alignment.Center,
      ) {
        Text(
          view.value,
          style = TextStyle(color = tones.ink, fontSize = fitted(context, fit(view.value, 42f, 19f)), fontWeight = FontWeight.Bold, fontFamily = CONDENSED),
          maxLines = 1,
        )
      }
    }
    Spacer(GlanceModifier.width(12.dp))
    TitleBlock(view, ink, content.config.layout == WidgetLayout.DETAILED, GlanceModifier.defaultWeight())
  }
}

// Minimal: one big thin number, a rule, and room.

@Composable
private fun MinimalHero(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  val size = LocalSize.current
  val detailed = content.config.layout == WidgetLayout.DETAILED
  val numberDp = fit(view.value, size.width.value - 36, ((size.height.value - 96) * 0.95f).coerceIn(28f, 96f))
  Column(modifier = modifier.padding(horizontal = 18.dp, vertical = 16.dp)) {
    if (detailed) Text(view.item.kind.label.uppercase(), style = textStyle(ink.secondary, 10.sp, weight = FontWeight.Medium), maxLines = 1)
    Spacer(GlanceModifier.defaultWeight())
    Text(view.value, style = TextStyle(color = ink.text, fontSize = fitted(context, numberDp), fontFamily = THIN), maxLines = 1)
    if (view.unit.isNotEmpty()) Text(view.unit, style = textStyle(ink.secondary, 13.sp), maxLines = 1)
    Spacer(GlanceModifier.height(8.dp))
    Box(modifier = GlanceModifier.fillMaxWidth().height(1.dp).background(ink.divider)) {}
    Spacer(GlanceModifier.height(8.dp))
    Text(view.item.title, style = textStyle(ink.text, 14.sp, weight = FontWeight.Medium), maxLines = 1)
    if (detailed) Text(view.line, style = textStyle(ink.line(view), 12.sp), maxLines = 1)
  }
}

@Composable
private fun MinimalRow(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
    Text(
      view.value,
      style = TextStyle(color = ink.text, fontSize = fitted(context, fit(view.value, 64f, 26f)), fontFamily = THIN),
      maxLines = 1,
      modifier = GlanceModifier.width(70.dp),
    )
    TitleBlock(view, ink, content.config.layout == WidgetLayout.DETAILED, GlanceModifier.defaultWeight())
  }
}

// Retro Flip: a tile for each digit, split by a seam.

/** The tiles for a value: one per digit, or a single tile for a word or a very long number. */
private fun flipCells(value: String): List<String> {
  val digits = value.filter(Char::isDigit)
  return if (digits.isNotEmpty() && digits.length == value.count { it.isLetterOrDigit() } && digits.length <= 7) digits.map(Char::toString) else listOf(value)
}

@Composable
private fun FlipTile(content: WidgetContent, text: String, width: Float, height: Float, fontDp: Float) {
  val context = LocalContext.current
  Box(
    modifier = GlanceModifier
      .width(width.dp)
      .height(height.dp)
      .background(ImageProvider(R.drawable.days_widgets_round_small), colorFilter = ColorFilter.tint(themed(content, TILE))),
    contentAlignment = Alignment.Center,
  ) {
    Text(text, style = TextStyle(color = themed(content, TILE_TEXT), fontSize = fitted(context, fontDp), fontWeight = FontWeight.Bold, fontFamily = CONDENSED), maxLines = 1)
    Box(modifier = GlanceModifier.fillMaxWidth().height(2.dp).background(themed(content, SEAM))) {}
  }
}

@Composable
private fun FlipTiles(content: WidgetContent, value: String, maxWidth: Float, maxHeight: Float) {
  val cells = flipCells(value)
  val gap = 4f
  Row(verticalAlignment = Alignment.CenterVertically) {
    if (cells.size == 1 && cells[0].length > 1) {
      // A word on one wide tile.
      val fontDp = min(maxHeight * 0.55f, fit(cells[0], maxWidth - 20, 40f))
      FlipTile(content, cells[0], min(maxWidth, widthOf(cells[0]) * fontDp + 24), fontDp * 1.6f, fontDp)
    } else {
      val tileWidth = min((maxWidth - gap * (cells.size - 1)) / cells.size, maxHeight / 1.4f)
      cells.forEachIndexed { index, cell ->
        Box(modifier = GlanceModifier.padding(start = if (index == 0) 0.dp else gap.dp)) {
          FlipTile(content, cell, tileWidth, tileWidth * 1.4f, tileWidth * 0.95f)
        }
      }
    }
  }
}

@Composable
private fun FlipHero(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val size = LocalSize.current
  val detailed = content.config.layout == WidgetLayout.DETAILED
  Column(
    modifier = modifier.padding(12.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
    verticalAlignment = Alignment.CenterVertically,
  ) {
    FlipTiles(content, view.value, size.width.value - 24, (size.height.value - 70) .coerceAtLeast(30f))
    Spacer(GlanceModifier.height(8.dp))
    if (view.unit.isNotEmpty()) {
      Text(view.unit.uppercase(), style = TextStyle(color = ink.secondary, fontSize = 10.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center), maxLines = 1)
    }
    Text(
      view.item.title,
      style = TextStyle(color = ink.text, fontSize = 14.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center),
      maxLines = if (detailed) 2 else 1,
    )
  }
}

@Composable
private fun FlipRow(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
    TitleBlock(view, ink, content.config.layout == WidgetLayout.DETAILED, GlanceModifier.defaultWeight())
    Spacer(GlanceModifier.width(8.dp))
    FlipTiles(content, view.value, 110f, 30f)
  }
}

// Orbit: a ring that fills along the way; dashed when there's no honest measure.

@Composable
private fun OrbitRing(content: WidgetContent, view: ItemView, ink: Ink, diameter: Float, centre: Boolean) {
  val context = LocalContext.current
  val tones = Tones(content, view.item)
  val progress = progressOf(view.item, content.today)
  val px = Drawings.px(context, diameter)
  val stroke = (diameter * 0.08f).coerceIn(3f, 12f) * (px / diameter)
  val track = Drawings.ring(px, stroke, dashed = progress == null)
  val arc = progress?.takeIf { it > 0 }?.let { Drawings.arc(px, stroke, it) }
  Box(modifier = GlanceModifier.size(diameter.dp), contentAlignment = Alignment.Center) {
    Image(ImageProvider(track), null, GlanceModifier.fillMaxSize(), colorFilter = ColorFilter.tint(if (progress == null) ink.secondary else ink.divider))
    if (arc != null) Image(ImageProvider(arc), null, GlanceModifier.fillMaxSize(), colorFilter = ColorFilter.tint(if (view.urgent) ink.danger else tones.ink))
    if (centre) {
      val inner = diameter * 0.72f
      Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(
          view.value,
          style = TextStyle(color = ink.text, fontSize = fitted(context, fit(view.value, inner, diameter * 0.3f)), fontWeight = FontWeight.Bold, fontFamily = CONDENSED),
          maxLines = 1,
        )
        if (view.unit.isNotEmpty() && diameter >= 80) Text(shortUnit(view.unit), style = textStyle(ink.secondary, 10.sp), maxLines = 1)
      }
    }
  }
}

@Composable
private fun OrbitHero(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val size = LocalSize.current
  val wide = size.width > size.height * 1.3f
  val detailed = content.config.layout == WidgetLayout.DETAILED
  if (wide) {
    Row(modifier = modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
      OrbitRing(content, view, ink, (size.height.value - 32).coerceIn(48f, 220f), centre = true)
      Spacer(GlanceModifier.width(16.dp))
      Column(modifier = GlanceModifier.defaultWeight()) {
        Text(view.item.title, style = textStyle(ink.text, 16.sp, weight = FontWeight.Medium), maxLines = 2)
        if (detailed) Text(view.line, style = textStyle(ink.line(view), 12.sp), maxLines = 2)
        progressOf(view.item, content.today)?.let {
          Text("${(it * 100).roundToInt()}% of the way", style = textStyle(ink.secondary, 12.sp), maxLines = 1)
        }
      }
    }
  } else {
    Column(
      modifier = modifier.padding(12.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      OrbitRing(content, view, ink, min(size.width.value - 24, size.height.value - 50).coerceIn(48f, 260f), centre = true)
      Spacer(GlanceModifier.height(6.dp))
      Text(view.item.title, style = TextStyle(color = ink.text, fontSize = 13.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center), maxLines = 1)
    }
  }
}

@Composable
private fun OrbitRow(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
    OrbitRing(content, view, ink, 34f, centre = false)
    Spacer(GlanceModifier.width(12.dp))
    TitleBlock(view, ink, content.config.layout == WidgetLayout.DETAILED, GlanceModifier.defaultWeight())
    Spacer(GlanceModifier.width(8.dp))
    RowCount(view, ink.text, ink.secondary)
  }
}

// Memories: the cover photo behind the count; the item's colour without one.

@Composable
private fun MemoriesHero(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  val size = LocalSize.current
  val tones = Tones(content, view.item)
  val longest = max(size.width.value, size.height.value) * context.resources.displayMetrics.density
  val photo = view.item.photo?.let { Photos.load(context, it, longest.roundToInt().coerceIn(64, 720)) }
  val number = if (photo != null) ColorProvider(Color.White) else tones.ink
  val text = if (photo != null) ColorProvider(Color(0xF2FFFFFF)) else ink.text
  val numberDp = fit(view.value, size.width.value - 28, ((size.height.value - 70) * 0.6f).coerceIn(26f, 80f))
  Box(modifier = modifier) {
    if (photo != null) {
      Image(ImageProvider(photo), null, GlanceModifier.fillMaxSize(), contentScale = ContentScale.Crop)
      Image(ImageProvider(R.drawable.days_widgets_scrim), null, GlanceModifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
    } else {
      Image(
        ImageProvider(R.drawable.days_widgets_background),
        null,
        GlanceModifier.fillMaxSize(),
        contentScale = ContentScale.FillBounds,
        colorFilter = ColorFilter.tint(tones.tint),
      )
    }
    Column(modifier = GlanceModifier.fillMaxSize().padding(14.dp), verticalAlignment = Alignment.Bottom) {
      if (photo == null && content.config.layout == WidgetLayout.DETAILED && size.height >= 190.dp) {
        Text("Add a cover photo in the app to see it here", style = textStyle(ink.secondary, 11.sp), maxLines = 2)
        Spacer(GlanceModifier.defaultWeight())
      }
      Text(view.value, style = TextStyle(color = number, fontSize = fitted(context, numberDp), fontWeight = FontWeight.Bold, fontFamily = CONDENSED), maxLines = 1)
      if (view.unit.isNotEmpty()) Text(view.unit, style = textStyle(text, 12.sp), maxLines = 1)
      Text(view.item.title, style = textStyle(text, 15.sp, weight = FontWeight.Medium), maxLines = 2)
    }
  }
}

@Composable
private fun MemoriesRow(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  val tones = Tones(content, view.item)
  val photo = view.item.photo?.let { Photos.load(context, it, Drawings.px(context, 44f)) }
  Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
    if (photo != null) {
      Image(ImageProvider(photo), null, GlanceModifier.size(42.dp).cornerRadius(10.dp), contentScale = ContentScale.Crop)
    } else {
      Box(
        modifier = GlanceModifier.size(42.dp).background(ImageProvider(R.drawable.days_widgets_round_small), colorFilter = ColorFilter.tint(tones.tint)),
        contentAlignment = Alignment.Center,
      ) {
        Text(view.item.title.take(1).uppercase(), style = TextStyle(color = tones.ink, fontSize = 18.sp, fontWeight = FontWeight.Bold), maxLines = 1)
      }
    }
    Spacer(GlanceModifier.width(12.dp))
    TitleBlock(view, ink, content.config.layout == WidgetLayout.DETAILED, GlanceModifier.defaultWeight())
    Spacer(GlanceModifier.width(8.dp))
    RowCount(view, tones.ink, ink.secondary)
  }
}

// Ticket: a stub with a tear line and a printed stripe that encodes nothing.

@Composable
private fun TicketHero(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  val size = LocalSize.current
  val tones = Tones(content, view.item)
  val detailed = content.config.layout == WidgetLayout.DETAILED
  val stub = size.width >= 140.dp
  val stubWidth = (size.width.value * 0.24f).coerceIn(34f, 64f)
  val main = size.width.value - (if (stub) stubWidth + 4 else 0f) - 24
  // A small widget has room for one line of title under the number, and the date under that.
  val roomy = size.height >= 190.dp
  val numberDp = fit(view.value, main, ((size.height.value - 96) * 0.75f).coerceIn(24f, 76f))
  Box(modifier = modifier) {
    Image(
      ImageProvider(R.drawable.days_widgets_background),
      null,
      GlanceModifier.fillMaxSize(),
      contentScale = ContentScale.FillBounds,
      colorFilter = ColorFilter.tint(tones.tint),
    )
    Row(modifier = GlanceModifier.fillMaxSize()) {
      Column(modifier = GlanceModifier.defaultWeight().fillMaxHeight().padding(start = 14.dp, top = 12.dp, end = 10.dp, bottom = 12.dp)) {
        Text(kindLine(view.item), style = TextStyle(color = tones.ink, fontSize = 10.sp, fontWeight = FontWeight.Bold), maxLines = 1)
        Spacer(GlanceModifier.defaultWeight())
        Text(view.value, style = TextStyle(color = tones.ink, fontSize = fitted(context, numberDp), fontWeight = FontWeight.Bold, fontFamily = CONDENSED), maxLines = 1)
        if (view.unit.isNotEmpty()) Text(view.unit.uppercase(), style = TextStyle(color = ink.text, fontSize = 10.sp, fontWeight = FontWeight.Bold), maxLines = 1)
        Spacer(GlanceModifier.height(4.dp))
        Text(view.item.title, style = textStyle(ink.text, 14.sp, weight = FontWeight.Medium), maxLines = if (detailed && roomy) 2 else 1)
        if (detailed) Text(view.line, style = textStyle(ink.line(view), 11.sp), maxLines = 1)
      }
      if (stub) {
        val (dotsWidth, dotsHeight) = Drawings.px(context, 4f, size.height.value)
        Image(
          ImageProvider(Drawings.perforation(dotsWidth, dotsHeight)),
          null,
          GlanceModifier.width(4.dp).fillMaxHeight(),
          contentScale = ContentScale.FillBounds,
          colorFilter = ColorFilter.tint(tones.ink),
        )
        val (barWidth, barHeight) = Drawings.px(context, stubWidth - 20, size.height.value - 28)
        Box(modifier = GlanceModifier.width(stubWidth.dp).fillMaxHeight().padding(horizontal = 10.dp, vertical = 14.dp)) {
          Image(
            ImageProvider(Drawings.barcode(barWidth, barHeight)),
            null,
            GlanceModifier.fillMaxSize(),
            contentScale = ContentScale.FillBounds,
            colorFilter = ColorFilter.tint(tones.ink),
          )
        }
      }
    }
  }
}

@Composable
private fun TicketRow(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  val size = LocalSize.current
  val tones = Tones(content, view.item)
  Box(modifier = modifier.padding(vertical = 2.dp)) {
    Row(
      modifier = GlanceModifier
        .fillMaxSize()
        .background(ImageProvider(R.drawable.days_widgets_round_small), colorFilter = ColorFilter.tint(tones.tint)),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      // Little padding above and below: three rows share a medium widget's 146 dp, and each has two lines.
      TitleBlock(view, ink, content.config.layout == WidgetLayout.DETAILED, GlanceModifier.defaultWeight().padding(start = 12.dp, end = 8.dp, top = 2.dp, bottom = 2.dp))
      if (size.width >= 200.dp) {
        val (dotsWidth, dotsHeight) = Drawings.px(context, 3f, 44f)
        Image(
          ImageProvider(Drawings.perforation(dotsWidth, dotsHeight)),
          null,
          GlanceModifier.width(3.dp).height(36.dp),
          contentScale = ContentScale.FillBounds,
          colorFilter = ColorFilter.tint(tones.ink),
        )
      }
      Box(modifier = GlanceModifier.width(70.dp), contentAlignment = Alignment.Center) {
        RowCount(view, tones.ink, ink.text)
      }
    }
  }
}

// Digital LCD: segment-like digits over their unlit "8"s, on a little screen.

/** The unlit segments behind a value: an 8 for every character, so the two line up in a fixed-width face. */
private fun ghostOf(value: String): String = value.map { if (it.isLetterOrDigit()) '8' else it }.joinToString("")

@Composable
private fun LcdDigits(content: WidgetContent, value: String, fontDp: Float) {
  val context = LocalContext.current
  Box(contentAlignment = Alignment.CenterEnd) {
    Text(ghostOf(value), style = TextStyle(color = themed(content, LCD_GHOST), fontSize = fitted(context, fontDp), fontWeight = FontWeight.Bold, fontFamily = MONO), maxLines = 1)
    Text(value.uppercase(), style = TextStyle(color = themed(content, LCD_SEGMENT), fontSize = fitted(context, fontDp), fontWeight = FontWeight.Bold, fontFamily = MONO), maxLines = 1)
  }
}

@Composable
private fun LcdHero(content: WidgetContent, view: ItemView, modifier: GlanceModifier) {
  val size = LocalSize.current
  val label = themed(content, LCD_LABEL)
  val segment = themed(content, LCD_SEGMENT)
  val digitDp = fit(view.value, size.width.value - 40, ((size.height.value - 86) * 0.9f).coerceIn(20f, 80f), mono = true)
  Box(modifier = modifier) {
    Image(
      ImageProvider(R.drawable.days_widgets_background),
      null,
      GlanceModifier.fillMaxSize(),
      contentScale = ContentScale.FillBounds,
      colorFilter = ColorFilter.tint(themed(content, LCD_BODY)),
    )
    Box(modifier = GlanceModifier.fillMaxSize().padding(8.dp)) {
      Column(
        modifier = GlanceModifier
          .fillMaxSize()
          .background(ImageProvider(R.drawable.days_widgets_round_medium), colorFilter = ColorFilter.tint(themed(content, LCD_SCREEN)))
          .padding(horizontal = 12.dp, vertical = 10.dp),
      ) {
        Text(kindLine(view.item), style = TextStyle(color = label, fontSize = 10.sp, fontFamily = MONO), maxLines = 1)
        Spacer(GlanceModifier.defaultWeight())
        Row(modifier = GlanceModifier.fillMaxWidth(), horizontalAlignment = Alignment.End) { LcdDigits(content, view.value, digitDp) }
        Text(
          view.unit.uppercase().ifEmpty { if (view.urgent) "!" else " " },
          style = TextStyle(color = label, fontSize = 10.sp, fontFamily = MONO, textAlign = TextAlign.End),
          maxLines = 1,
          modifier = GlanceModifier.fillMaxWidth(),
        )
        Spacer(GlanceModifier.height(4.dp))
        Text(view.item.title, style = TextStyle(color = segment, fontSize = 13.sp, fontFamily = MONO), maxLines = 1)
        if (content.config.layout == WidgetLayout.DETAILED && size.height >= 150.dp) {
          Text(view.line, style = TextStyle(color = label, fontSize = 10.sp, fontFamily = MONO), maxLines = 1)
        }
      }
    }
  }
}

@Composable
private fun LcdRow(content: WidgetContent, view: ItemView, modifier: GlanceModifier) {
  val label = themed(content, LCD_LABEL)
  val segment = themed(content, LCD_SEGMENT)
  Box(modifier = modifier.padding(vertical = 2.dp)) {
    Row(
      modifier = GlanceModifier
        .fillMaxSize()
        .background(ImageProvider(R.drawable.days_widgets_round_small), colorFilter = ColorFilter.tint(themed(content, LCD_SCREEN)))
        .padding(horizontal = 10.dp, vertical = 4.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Column(modifier = GlanceModifier.defaultWeight()) {
        Text(view.item.title, style = TextStyle(color = segment, fontSize = 13.sp, fontFamily = MONO), maxLines = 1)
        Text(rowLine(view, content.config.layout == WidgetLayout.DETAILED), style = TextStyle(color = label, fontSize = 10.sp, fontFamily = MONO), maxLines = 1)
      }
      Spacer(GlanceModifier.width(6.dp))
      LcdDigits(content, view.value, if (view.isWord) 14f else 20f)
    }
  }
}

// Journey: a fixed grid of dots, filled by how far along the item is. Never one dot a day.

/** Columns and rows for 48 dots, by the grid's shape. */
private fun gridShape(ratio: Float): Pair<Int, Int> =
  when {
    ratio >= 2.6f -> 16 to 3
    ratio >= 1.7f -> 12 to 4
    ratio >= 1.1f -> 8 to 6
    else -> 6 to 8
  }

@Composable
private fun JourneyHero(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  val size = LocalSize.current
  val tones = Tones(content, view.item)
  val progress = progressOf(view.item, content.today)
  val small = size.height < 170.dp
  val gridWidth = size.width.value - 28
  val gridHeight = (size.height.value - 24 - (if (small) 56f else 76f) - 8).coerceAtLeast(20f)
  val (columns, rows) = gridShape(gridWidth / gridHeight)
  val (widthPx, heightPx) = Drawings.px(context, gridWidth, gridHeight)
  val filled = progress?.let { filledCells(it, columns * rows) }
  Column(modifier = modifier.padding(horizontal = 14.dp, vertical = 12.dp)) {
    Box(modifier = GlanceModifier.width(gridWidth.dp).height(gridHeight.dp)) {
      Image(ImageProvider(Drawings.grid(widthPx, heightPx, columns, rows, null)), null, GlanceModifier.fillMaxSize(), ContentScale.FillBounds, ColorFilter.tint(ink.divider))
      if (filled != null && filled > 0) {
        Image(
          ImageProvider(Drawings.grid(widthPx, heightPx, columns, rows, filled)),
          null,
          GlanceModifier.fillMaxSize(),
          ContentScale.FillBounds,
          ColorFilter.tint(if (view.urgent) ink.danger else tones.ink),
        )
      }
    }
    Spacer(GlanceModifier.height(8.dp))
    Row(verticalAlignment = Alignment.Bottom) {
      Text(
        view.value,
        style = TextStyle(color = ink.text, fontSize = fitted(context, fit(view.value, gridWidth * 0.6f, if (small) 26f else 34f)), fontWeight = FontWeight.Bold, fontFamily = CONDENSED),
        maxLines = 1,
      )
      if (view.unit.isNotEmpty()) {
        Spacer(GlanceModifier.width(5.dp))
        Text(view.unit, style = textStyle(ink.secondary, 11.sp), maxLines = 1, modifier = GlanceModifier.padding(bottom = 4.dp))
      }
    }
    Text(view.item.title, style = textStyle(ink.text, 13.sp, weight = FontWeight.Medium), maxLines = 1)
    if (!small) Text(journeyLegend(view, progress), style = textStyle(ink.line(view), 11.sp), maxLines = 1)
  }
}

@Composable
private fun JourneyRow(content: WidgetContent, view: ItemView, ink: Ink, modifier: GlanceModifier) {
  val context = LocalContext.current
  val size = LocalSize.current
  val tones = Tones(content, view.item)
  val progress = progressOf(view.item, content.today)
  val stripWidth = (size.width.value - 28 - 80).coerceIn(60f, 260f)
  val (widthPx, heightPx) = Drawings.px(context, stripWidth, 6f)
  val cells = 12
  val filled = progress?.let { filledCells(it, cells) }
  Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
    Column(modifier = GlanceModifier.defaultWeight()) {
      Text(view.item.title, style = textStyle(ink.text, 14.sp, weight = FontWeight.Medium), maxLines = 1)
      Spacer(GlanceModifier.height(5.dp))
      Box(modifier = GlanceModifier.width(stripWidth.dp).height(6.dp)) {
        Image(ImageProvider(Drawings.strip(widthPx, heightPx, cells, null)), null, GlanceModifier.fillMaxSize(), ContentScale.FillBounds, ColorFilter.tint(ink.divider))
        if (filled != null && filled > 0) {
          Image(
            ImageProvider(Drawings.strip(widthPx, heightPx, cells, filled)),
            null,
            GlanceModifier.fillMaxSize(),
            ContentScale.FillBounds,
            ColorFilter.tint(if (view.urgent) ink.danger else tones.ink),
          )
        }
      }
    }
    Spacer(GlanceModifier.width(10.dp))
    RowCount(view, ink.text, ink.secondary)
  }
}
