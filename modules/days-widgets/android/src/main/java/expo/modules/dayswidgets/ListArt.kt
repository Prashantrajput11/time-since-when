package expo.modules.dayswidgets

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import android.os.Build

/*
 * The journey bar, the Coming up list and the widgets' messages, plus turning any of
 * the drawings into the picture a widget shows.
 */

internal object WidgetPictures {
  /** The most pixels one widget picture gets, well inside what a home screen accepts. */
  private const val MAX_PIXELS = 1_500_000f

  /** The home screen's corner radius for widgets, in dp. */
  fun cornerRadius(context: Context): Float {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return 20f
    val res = context.resources
    return runCatching { res.getDimension(android.R.dimen.system_app_widget_background_radius) / res.displayMetrics.density }.getOrDefault(20f)
  }

  /** A [w] × [h] dp picture with rounded corners, drawn by [draw] in dp. */
  fun render(context: Context, w: Float, h: Float, radius: Float, maxPixels: Float = MAX_PIXELS, draw: Canvas.(Float, Float) -> Unit): Bitmap {
    var density = context.resources.displayMetrics.density
    val pixels = w * h * density * density
    if (pixels > maxPixels) density *= Math.sqrt((maxPixels / pixels).toDouble()).toFloat()
    val bw = maxOf(1, Math.round(w * density))
    val bh = maxOf(1, Math.round(h * density))
    val bitmap = Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    canvas.scale(bw / w, bh / h)
    drawRounded(canvas, w, h, radius, draw)
    return bitmap
  }

  /** Draws with [draw], then cuts the corners round (anti-aliased, unlike a clip). */
  fun drawRounded(canvas: Canvas, w: Float, h: Float, radius: Float, draw: Canvas.(Float, Float) -> Unit) {
    val layer = canvas.saveLayer(0f, 0f, w, h, null)
    canvas.draw(w, h)
    // Erase what lies outside the rounded rectangle: a blend only reaches the pixels a shape covers,
    // so the shape drawn is the outside (an inverse fill), not the rectangle itself.
    val outside = Path().apply {
      addRoundRect(RectF(0f, 0f, w, h), radius, radius, Path.Direction.CW)
      fillType = Path.FillType.INVERSE_WINDING
    }
    val eraser = Paint(Paint.ANTI_ALIAS_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_OUT) }
    canvas.drawPath(outside, eraser)
    canvas.restoreToCount(layer)
  }
}

private val RIGHT = Paint.Align.RIGHT

/** The sticker paths that read best filled; the rest are outlines. */
private fun filled(sticker: Sticker) = sticker == Sticker.PLANE || sticker == Sticker.HEART || sticker == Sticker.STAR

/** The traveller on the journey bar: the plane unless another sticker was chosen. */
private fun traveller(style: WidgetStyle) = if (style.sticker == Sticker.NONE) Sticker.PLANE else style.sticker

private const val JOURNEY_PLANE = "M3 13 L21 6 L14 21 L11 14 Z"

internal object JourneyArt {
  /** The journey widget: the title and count, over a dashed road with the traveller along it. */
  fun draw(canvas: Canvas, scene: Scene, w: Float, h: Float) {
    if (h < 110f) {
      val k = h / 80f
      canvas.save()
      canvas.scale(k, k)
      canvas.short(scene, w / k, 80f)
      canvas.restore()
    } else {
      val k = minOf(w, h) / 176f
      canvas.save()
      canvas.scale(k, k)
      canvas.tall(scene, w / k, h / k)
      canvas.restore()
    }
  }

  private fun Canvas.road(s: Scene, left: Float, right: Float, top: Float, icon: Float) {
    val p = s.poster
    val done = p.progress ?: 0f
    val mid = top + icon / 2f
    val start = left + 4f
    val end = right - icon * 0.7f
    drawLine(start, mid, end, mid, dashes(Hue.DASH, 2f, 5f, 4f))
    val at = start + (end - start) * done
    if (done > 0f) drawLine(start, mid, at, mid, line(s.colour, 2f).apply { strokeCap = Paint.Cap.BUTT })
    drawCircle(left + 4f, mid, icon * 0.2f, fill(s.colour))
    // The flag at the end, until the traveller gets there.
    val arrived = done >= 0.999f
    val flagScale = icon / 20f
    if (!arrived) svg("M2 19 V2 L12 6 L2 10", line(Hue.INK, 1.8f), right - 14f * flagScale, top, flagScale)
    // The traveller, most of the way along (at the very end once it's there).
    val who = traveller(s.style)
    val path = if (who == Sticker.PLANE) JOURNEY_PLANE else who.path ?: JOURNEY_PLANE
    val scale = icon / 24f
    val x = if (arrived) right - icon else (at - icon * 0.3f).coerceIn(left, end - icon * 0.5f)
    drawCircle(x + icon / 2f, mid, icon * 0.62f, fill(Hue.CREAM))
    save()
    // The plane flies along the road, nose to the flag.
    if (who == Sticker.PLANE) rotate(40f, x + icon / 2f, mid)
    svg(path, if (filled(who)) fill(s.colour) else line(s.colour, 1.9f), x, top, scale)
    restore()
  }

  private fun Canvas.short(s: Scene, w: Float, h: Float) {
    val p = s.poster
    drawRect(0f, 0f, w, h, fill(Hue.CREAM))
    val num = s.number(s.fonts.numbers, 24f, Hue.INK)
    val unitPen = pen(s.fonts.regular, 12f, Hue.GREY)
    val number = num.fit(p.number, w * 0.3f)
    val unit = unitPen.fit(p.unit, w * 0.3f)
    val unitW = unitPen.measureText(unit)
    val numW = num.measureText(number)
    val titlePen = s.title(s.fonts.semibold, 14f, Hue.INK)
    val title = titlePen.fit(p.title, w - 32f - numW - unitW - 16f)
    val rowTop = 14f
    val base = num.baseline(rowTop, 1f)
    // Title, number and unit share a baseline.
    titlePen.textAlign = Paint.Align.LEFT
    drawText(title, 16f, base, titlePen)
    unitPen.textAlign = RIGHT
    drawText(unit, w - 16f, base, unitPen)
    num.textAlign = RIGHT
    drawText(number, w - 16f - unitW - (if (unit.isEmpty()) 0f else 4f), base, num)
    road(s, 16f, w - 16f, h - 14f - 20f, 20f)
  }

  private fun Canvas.tall(s: Scene, w: Float, h: Float) {
    val p = s.poster
    drawRect(0f, 0f, w, h, fill(Hue.CREAM))
    val kicker = pen(s.fonts.bold, 10f, Hue.GREY, 0.14f)
    label(kicker.fit(p.kicker, w * 0.5f), 18f, 18f, kicker)
    val num = s.number(s.fonts.numbers, 64f, Hue.INK)
    val number = num.fit(p.number, w * 0.4f)
    label(number, w - 18f, 16f, num, 0.9f, RIGHT)
    val unitPen = pen(s.fonts.regular, 12f, Hue.GREY)
    label(unitPen.fit(p.unit, w * 0.4f), w - 18f, 16f + num.box(0.9f) + 2f, unitPen, align = RIGHT)
    val titlePen = s.title(s.fonts.titles, 22f, Hue.INK)
    val room = w - 36f - num.measureText(number) - 16f
    label(titlePen.fit(p.title, room), 18f, 18f + kicker.box() + 4f, titlePen, 1.1f)
    val linePen = pen(s.fonts.regular, 12f, Hue.GREY)
    label(linePen.fit(p.line, room), 18f, 18f + kicker.box() + 4f + titlePen.box(1.1f) + 2f, linePen)

    val icon = 28f
    val roadTop = h - 18f - 16f - 8f - icon
    road(s, 18f, w - 18f, roadTop, icon)
    val notePen = pen(s.fonts.regular, 11f, Hue.GREY)
    p.progressNote?.takeIf { it != p.line }?.let { note -> label(notePen.fit(note, w - 36f), 18f, h - 18f - notePen.box(), notePen) }
  }
}

/** The Coming up list's rows: where each sits, in dp, so the widget can make each one tappable. */
internal object ListLayout {
  const val PAD_TOP = 14f
  const val HEADER = 15f
  const val ROW = 38f
  const val GAP = 6f

  /** How many rows fit [h] dp. */
  fun rows(h: Float): Int = maxOf(1, ((h - PAD_TOP - HEADER - GAP - 12f + GAP) / (ROW + GAP)).toInt()).coerceAtMost(8)

  fun rowTop(i: Int): Float = PAD_TOP + HEADER + GAP + i * (ROW + GAP)
}

internal object ListArt {
  private class Colours(val paper: Int, val text: Int, val secondary: Int, val faint: Int, val page: Int, val border: Int)

  private val light = Colours(Hue.CREAM, Hue.INK, Hue.GREY, Hue.MUTED, Hue.CREAM, Hue.TRACK)
  private val dark = Colours(0xFF1F1A17.toInt(), Hue.LIGHT_TEXT, 0xFFB3A89C.toInt(), 0xFF8C8177.toInt(), 0xFF2B2420.toInt(), 0xFF3A322C.toInt())

  /** The list, drawn in dp; [rows] are the items (null where one was picked but is gone). */
  fun draw(canvas: Canvas, fonts: StudioFonts, rows: List<Pair<Poster, Int>?>, darkPaper: Boolean, header: String, w: Float, h: Float) = with(canvas) {
    val c = if (darkPaper) dark else light
    drawRect(0f, 0f, w, h, fill(c.paper))
    val head = pen(fonts.bold, 11f, c.secondary, 0.14f)
    label(head.fit(header.uppercase(), w * 0.6f), 16f, ListLayout.PAD_TOP, head)
    val brand = pen(fonts.regular, 11f, c.faint)
    label("Days Tracker", w - 16f, ListLayout.PAD_TOP, brand, align = RIGHT)
    rows.forEachIndexed { i, row ->
      val top = ListLayout.rowTop(i)
      val mid = top + ListLayout.ROW / 2f
      val page = RectF(16f, mid - 15f, 46f, mid + 15f)
      if (row == null) {
        drawRoundRect(page, 8f, 8f, line(c.border, 1f))
        val gone = pen(fonts.semibold, 14f, c.secondary)
        label(gone.fit("No longer here", w - 80f), 58f, mid - gone.box() / 2f, gone)
        return@forEachIndexed
      }
      val (p, colour) = row
      drawRoundRect(page, 8f, 8f, fill(c.page))
      save()
      clipPath(rounded(page, 8f))
      drawRect(page.left, page.top, page.right, page.top + 9f, fill(colour))
      restore()
      drawRoundRect(page, 8f, 8f, line(c.border, 1f))
      // The date's day on the page, like the app's calendar pages.
      if (p.day.isNotEmpty()) {
        val dayPen = pen(fonts.numbers, 13f, c.text)
        label(p.day, page.centerX(), page.top + 9f + (page.height() - 9f - dayPen.box(1f)) / 2f, dayPen, 1f, Paint.Align.CENTER)
      }

      val num = pen(fonts.numbers, if (p.isWord) 18f else 28f, c.text)
      val unitPen = pen(fonts.regular, 11f, c.secondary)
      val number = num.fit(p.number, w * 0.28f)
      val unit = unitPen.fit(p.unit, w * 0.22f)
      val unitW = unitPen.measureText(unit)
      val base = num.baseline(mid - num.box(1f) / 2f, 1f)
      unitPen.textAlign = RIGHT
      drawText(unit, w - 16f, base, unitPen)
      num.textAlign = RIGHT
      val numberRight = w - 16f - unitW - if (unit.isEmpty()) 0f else 4f
      drawText(number, numberRight, base, num)

      val room = numberRight - num.measureText(number) - 12f - 58f
      val titlePen = pen(fonts.semibold, 14f, c.text)
      val datePen = pen(fonts.regular, 11f, c.secondary)
      val height = titlePen.box() + datePen.box()
      label(titlePen.fit(p.title, room), 58f, mid - height / 2f, titlePen)
      label(datePen.fit(p.line, room), 58f, mid - height / 2f + titlePen.box(), datePen)
    }
  }
}

internal object MessageArt {
  /** A note in place of a widget's content: Open the app, Nothing here yet, No longer here. */
  fun draw(canvas: Canvas, fonts: StudioFonts, title: String, body: String, w: Float, h: Float) = with(canvas) {
    drawRect(0f, 0f, w, h, fill(Hue.CREAM))
    drawRect(0f, 0f, w, 8f, fill(StudioColour.CORAL.argb))
    val pad = if (w < 120f) 10f else 16f
    val titlePen = pen(fonts.titles, if (w < 120f) 13f else 16f, Hue.INK)
    val bodyPen = pen(fonts.regular, if (w < 120f) 10.5f else 12f, Hue.GREY)
    val width = w - 2 * pad
    val titleBlock = block(title, titlePen, width, 2, titlePen.textSize)
    val bodyBlock = block(body, bodyPen, width, if (h < 110f) 2 else 4, bodyPen.textSize * 0.85f)
    val height = titleBlock.height + 4f + bodyBlock.height
    val top = 8f + maxOf(0f, (h - 8f - height) / 2f)
    drawBlock(titleBlock, pad, top)
    drawBlock(bodyBlock, pad, top + titleBlock.height + 4f)
  }
}
