package expo.modules.dayswidgets

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import android.util.LruCache
import androidx.core.content.res.ResourcesCompat
import androidx.core.graphics.PathParser
import java.io.File

/*
 * The drawing kit the widget designs share: fonts, text that fits, shapes, SVG paths,
 * photos and stickers. Everything draws in the design's own units (dp on a 176 dp
 * square), on a Canvas the caller has scaled.
 */

/** The app's fonts, bundled in res/font (all SIL Open Font License). */
internal class StudioFonts private constructor(private val app: Context) {
  private fun load(id: Int): Typeface = runCatching { ResourcesCompat.getFont(app, id) }.getOrNull() ?: Typeface.DEFAULT

  /** Bricolage Grotesque condensed extra bold: the big numbers. */
  val numbers = load(R.font.days_widgets_bricolage_condensed)

  /** Bricolage Grotesque bold: titles on the larger layouts. */
  val titles = load(R.font.days_widgets_bricolage_title)
  val regular = load(R.font.days_widgets_dm_sans_regular)
  val medium = load(R.font.days_widgets_dm_sans_medium)
  val semibold = load(R.font.days_widgets_dm_sans_semibold)
  val bold = load(R.font.days_widgets_dm_sans_bold)
  val serif = load(R.font.days_widgets_instrument_serif)
  val serifItalic = load(R.font.days_widgets_instrument_serif_italic)
  val hand = load(R.font.days_widgets_caveat)
  val mono = load(R.font.days_widgets_jetbrains_mono)

  companion object {
    @Volatile private var instance: StudioFonts? = null

    fun get(context: Context): StudioFonts =
      instance ?: synchronized(this) { instance ?: StudioFonts(context.applicationContext).also { instance = it } }
  }
}

/** Colours the designs share. */
internal object Hue {
  val CREAM = 0xFFFFFDFA.toInt()
  val INK = 0xFF1C1B22.toInt()
  val GREY = 0xFF5F5C66.toInt()
  val MUTED = 0xFF9A96A0.toInt()
  val DASH = 0xFFDAD4C9.toInt()
  val TRACK = 0xFFE3DED5.toInt()
  val HOLE = 0x40000000
  val WHITE = 0xFFFFFFFF.toInt()
  val NIGHT = 0xFF141A2E.toInt()
  val MOON = 0xFFF5EFD2.toInt()
  val FLIP = 0xFF1C1B22.toInt()
  val FLIP_TILE = 0xFF2E2C35.toInt()
  val LIGHT_TEXT = 0xFFF4EDE3.toInt()
  val BROWN = 0xFF7A5E26.toInt()
}

internal fun pen(face: Typeface, size: Float, colour: Int, spacing: Float = 0f): TextPaint =
  TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
    typeface = face
    textSize = size
    color = colour
    letterSpacing = spacing
  }

/** The height of a line of text: [lh] times the size, or the font's own line height. */
internal fun TextPaint.box(lh: Float? = null): Float {
  val fm = fontMetrics
  return if (lh != null) lh * textSize else fm.descent - fm.ascent + fm.leading
}

/** Where the baseline goes for a line box starting at [top], placed as a browser does. */
internal fun TextPaint.baseline(top: Float, lh: Float? = null): Float {
  val fm = fontMetrics
  return top + (box(lh) - (fm.descent - fm.ascent)) / 2f - fm.ascent
}

/**
 * Shrinks this pen until [text] fits [max] wide, to no less than [minScale] of its size,
 * then ends it with an ellipsis if it still doesn't. Returns the text to draw.
 */
internal fun TextPaint.fit(text: String, max: Float, minScale: Float = 0.5f): String {
  if (max <= 0f) return ""
  val width = measureText(text)
  if (width <= max) return text
  textSize *= maxOf(minScale, max / width * 0.98f)
  if (measureText(text) <= max) return text
  return TextUtils.ellipsize(text, this, max, TextUtils.TruncateAt.END).toString()
}

internal fun Canvas.label(text: String, x: Float, top: Float, p: TextPaint, lh: Float? = null, align: Paint.Align = Paint.Align.LEFT) {
  if (text.isEmpty()) return
  p.textAlign = align
  drawText(text, x, p.baseline(top, lh), p)
}

/** One line in a [stack]. */
internal class Line(val text: String, val pen: TextPaint, val lh: Float? = null, val before: Float = 0f)

internal fun stackHeight(lines: List<Line>, gap: Float): Float =
  lines.foldIndexed(0f) { i, total, line -> total + line.before + line.pen.box(line.lh) + if (i > 0) gap else 0f }

/** Draws lines one under another from [top]; returns where the last one ends. */
internal fun Canvas.stack(lines: List<Line>, x: Float, top: Float, gap: Float, align: Paint.Align = Paint.Align.LEFT): Float {
  var y = top
  lines.forEachIndexed { i, line ->
    if (i > 0) y += gap
    y += line.before
    label(line.text, x, y, line.pen, line.lh, align)
    y += line.pen.box(line.lh)
  }
  return y
}

/** Text over up to [maxLines] lines, shrinking from the pen's size to [minSize] first. */
internal fun block(text: String, p: TextPaint, width: Float, maxLines: Int, minSize: Float, align: Layout.Alignment = Layout.Alignment.ALIGN_NORMAL, spacing: Float = 1f): StaticLayout {
  val w = maxOf(1, width.toInt())
  while (p.textSize > minSize && p.measureText(text) > width * maxLines * 0.92f) p.textSize -= 1f
  // Never split a word across lines: shrink until the longest one fits (to half size at most).
  val longest = text.split(' ').maxByOrNull { p.measureText(it) } ?: text
  val floor = minOf(minSize, p.textSize) * 0.5f
  while (p.textSize > floor && p.measureText(longest) > width) p.textSize -= 1f
  // One line if it fits at this size; otherwise wrap.
  return StaticLayout.Builder.obtain(text, 0, text.length, p, w)
    .setAlignment(align)
    .setMaxLines(maxLines)
    .setEllipsize(TextUtils.TruncateAt.END)
    .setIncludePad(false)
    .setLineSpacing(0f, spacing)
    .build()
}

internal fun Canvas.drawBlock(layout: StaticLayout, x: Float, top: Float) {
  save()
  translate(x, top)
  layout.draw(this)
  restore()
}

internal fun fill(colour: Int) = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = colour }

internal fun line(colour: Int, width: Float) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
  color = colour
  style = Paint.Style.STROKE
  strokeWidth = width
  strokeCap = Paint.Cap.ROUND
  strokeJoin = Paint.Join.ROUND
}

internal fun dashes(colour: Int, width: Float, dash: Float = 4.5f, gap: Float = 3f) = line(colour, width).apply {
  strokeCap = Paint.Cap.BUTT
  pathEffect = DashPathEffect(floatArrayOf(dash, gap), 0f)
}

internal fun shadowed(colour: Int, blur: Float, dy: Float, shadow: Int) = fill(colour).apply { setShadowLayer(blur, 0f, dy, shadow) }

private val parsedPaths = HashMap<String, Path>()

/** An SVG path's `d`, parsed once. */
internal fun svgPath(d: String): Path = synchronized(parsedPaths) { parsedPaths.getOrPut(d) { PathParser.createPathFromPathData(d) } }

internal fun Canvas.svg(d: String, paint: Paint, x: Float = 0f, y: Float = 0f, scale: Float = 1f) {
  save()
  translate(x, y)
  scale(scale, scale)
  drawPath(svgPath(d), paint)
  restore()
}

/** A horizontal progress bar. */
internal fun Canvas.bar(x: Float, y: Float, width: Float, height: Float, progress: Float, track: Int, colour: Int) {
  val r = height / 2f
  drawRoundRect(x, y, x + width, y + height, r, r, fill(track))
  if (progress > 0f) drawRoundRect(x, y, x + maxOf(height, width * progress), y + height, r, r, fill(colour))
}

/** A ring with its progress arc from the top, clockwise. */
internal fun Canvas.ring(cx: Float, cy: Float, radius: Float, stroke: Float, progress: Float?, track: Int, colour: Int) {
  drawCircle(cx, cy, radius, line(track, stroke))
  val done = progress ?: return
  if (done <= 0f) return
  if (done >= 1f) {
    drawCircle(cx, cy, radius, line(colour, stroke))
    return
  }
  drawArc(cx - radius, cy - radius, cx + radius, cy + radius, -90f, 360f * done, false, line(colour, stroke))
}

/** Stripes at 135°, as the Stripes design's repeating gradient. */
internal fun stripes(a: Int, b: Int, band: Float): Paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
  val step = band * 2f * 0.70710677f
  shader = LinearGradient(0f, 0f, step, step, intArrayOf(a, a, b, b), floatArrayOf(0f, 0.5f, 0.5f, 1f), Shader.TileMode.REPEAT)
}

/** The Sunny design's sunburst: 20 rays from the middle. */
internal fun Canvas.sunburst(w: Float, h: Float, a: Int, b: Int) {
  drawRect(0f, 0f, w, h, fill(b))
  val cx = w / 2f
  val cy = h / 2f
  val r = Math.hypot(w.toDouble(), h.toDouble()).toFloat()
  val paint = fill(a)
  for (i in 0 until 20) {
    drawArc(cx - r, cy - r, cx + r, cy + r, -90f + i * 18f, 9f, true, paint)
  }
}

internal fun Canvas.vertical(x: Float, top: Float, bottom: Float, paint: Paint) = drawLine(x, top, x, bottom, paint)

/** A top-to-bottom fade. */
internal fun fade(top: Float, bottom: Float, from: Int, to: Int) = Paint().apply {
  shader = LinearGradient(0f, top, 0f, bottom, from, to, Shader.TileMode.CLAMP)
}

/** Photos for the photo designs, decoded once and kept small. */
internal object Photos {
  private val cache = LruCache<String, Bitmap>(4)

  /** [path] decoded to about [maxSide] px on its longer side; null if it can't be read. */
  fun load(path: String?, maxSide: Int = 900): Bitmap? {
    if (path == null) return null
    val file = File(path)
    if (!file.isFile) return null
    val key = "$path@$maxSide@${file.lastModified()}"
    synchronized(cache) { cache.get(key) }?.let { return it }
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxSide) sample *= 2
    val bitmap = runCatching { BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = sample }) }.getOrNull() ?: return null
    synchronized(cache) { cache.put(key, bitmap) }
    return bitmap
  }
}

/** Draws [bitmap] to fill [dst], cropped from its middle. */
internal fun Canvas.photo(bitmap: Bitmap, dst: RectF) {
  val ratio = dst.width() / dst.height()
  val bw = bitmap.width.toFloat()
  val bh = bitmap.height.toFloat()
  val src = if (bw / bh > ratio) {
    val w = bh * ratio
    Rect(((bw - w) / 2f).toInt(), 0, ((bw + w) / 2f).toInt(), bh.toInt())
  } else {
    val h = bw / ratio
    Rect(0, ((bh - h) / 2f).toInt(), bw.toInt(), ((bh + h) / 2f).toInt())
  }
  drawBitmap(bitmap, src, dst, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
}

/** The Full photo design's sample: a sunset over the sea, drawn to cover [w] × [h]. */
internal fun Canvas.sunsetScene(w: Float, h: Float) {
  val scale = maxOf(w, h) / 176f
  save()
  translate((w - 176f * scale) / 2f, (h - 176f * scale) / 2f)
  scale(scale, scale)
  drawRect(0f, 0f, 176f, 110f, Paint().apply { shader = LinearGradient(0f, 0f, 0f, 110f, 0xFFE9865F.toInt(), 0xFFF8D9C2.toInt(), Shader.TileMode.CLAMP) })
  drawCircle(118f, 92f, 24f, fill(0xFFFFF1C9.toInt()))
  drawRect(0f, 104f, 176f, 176f, fill(0xFF2F5F7A.toInt()))
  svg("M0 118 L60 118 M84 124 L150 124 M20 132 L96 132 M112 140 L176 140", line(0xFF5C8FAE.toInt(), 2f))
  svg("M0 76 C18 70 30 86 46 100 L54 106 L0 106 Z", fill(0xFF3A2A22.toInt()))
  restore()
}

/** The Polaroid design's sample: mountains under a blue sky, drawn to cover [w] × [h]. */
internal fun Canvas.mountainScene(w: Float, h: Float) {
  val scale = maxOf(w / 120f, h / 96f)
  save()
  translate((w - 120f * scale) / 2f, (h - 96f * scale) / 2f)
  scale(scale, scale)
  drawRect(0f, 0f, 120f, 96f, fill(0xFFCFE2EE.toInt()))
  drawCircle(92f, 24f, 10f, fill(0xFFF2C230.toInt()))
  svg("M0 96 L0 64 L30 30 L52 56 L74 22 L120 74 L120 96 Z", fill(0xFF3A6888.toInt()))
  svg("M22 39 L30 30 L38 40 L33 37 L28 41 Z M66 33 L74 22 L83 35 L77 32 L71 36 Z", fill(Hue.WHITE))
  svg("M0 96 L0 80 L40 66 L80 82 L120 72 L120 96 Z", fill(0xFF2C5A45.toInt()))
  restore()
}

/** A photo, or the design's drawn scene without one, filling [dst]. */
internal fun Canvas.picture(bitmap: Bitmap?, dst: RectF, scene: Canvas.(Float, Float) -> Unit) {
  if (bitmap != null) {
    photo(bitmap, dst)
    return
  }
  save()
  clipRect(dst)
  translate(dst.left, dst.top)
  scene(dst.width(), dst.height())
  restore()
}

/** A sticker: the icon on a round badge with a cream rim and a soft shadow, a little tilted. */
internal fun Canvas.sticker(sticker: Sticker, cx: Float, cy: Float, size: Float, badge: Int, icon: Int, tilt: Float = -8f) {
  val path = sticker.path ?: return
  val r = size / 2f
  save()
  rotate(tilt, cx, cy)
  val rim = if (Tone.contrast(badge, Hue.CREAM) < 1.3) Hue.INK else Hue.CREAM
  drawCircle(cx, cy, r, shadowed(rim, 3f, 1.5f, 0x38000000))
  drawCircle(cx, cy, r - 2f, fill(badge))
  val scale = size * 0.55f / 24f
  svg(path, line(icon, 1.9f), cx - 12f * scale, cy - 12f * scale, scale)
  restore()
}

/** The Hearts design's heart (Material's favourite, viewBox 2 3 20 18.35). */
internal const val HEART = "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"

/** Draws the heart [width] wide with its top-left at ([x], [y]). */
internal fun Canvas.heart(x: Float, y: Float, width: Float, colour: Int) {
  val scale = width / 20f
  svg(HEART, fill(colour), x - 2f * scale, y - 3f * scale, scale)
}

/** The bunting's flag colours. */
internal val FLAGS = intArrayOf(0xFFC2452D.toInt(), 0xFFF2C230.toInt(), 0xFF2C6FB8.toInt(), 0xFF1D7D5C.toInt(), 0xFF6A4BC4.toInt(), 0xFFBD3D6B.toInt())

/** A string of flags hanging across [w], sagging [sag] in the middle, flags [size] tall. */
internal fun Canvas.bunting(w: Float, top: Float, sag: Float, size: Float, string: Int) {
  fun y(t: Float) = top + 2f * sag * t * (1f - t)
  val path = Path().apply {
    moveTo(0f, top)
    quadTo(w / 2f, top + 2f * sag, w, top)
  }
  drawPath(path, line(string, 1.5f).apply { strokeCap = Paint.Cap.BUTT })
  val half = size * 0.45f
  val count = maxOf(3, Math.round(w / (size * 1.33f)))
  for (i in 0 until count) {
    val cx = w * (i + 0.5f) / count
    val left = cx - half
    val right = cx + half
    val flag = Path().apply {
      moveTo(left, y(left / w) + 1f)
      lineTo(right, y(right / w) + 1f)
      lineTo(cx - 0.5f, (y(left / w) + y(right / w)) / 2f + size)
      close()
    }
    drawPath(flag, fill(FLAGS[i % FLAGS.size]))
  }
}

/** Night sky stars across [w] × [h]: the design's twelve, spread to the size, and more on wide widgets. */
internal fun Canvas.stars(w: Float, h: Float, colour: Int, skip: ((Float, Float) -> Boolean)? = null) {
  val base = arrayOf(
    floatArrayOf(18f, 20f, 1.2f, 1f), floatArrayOf(44f, 12f, 0.9f, 1f), floatArrayOf(70f, 30f, 1.4f, 1f),
    floatArrayOf(96f, 14f, 1f, 1f), floatArrayOf(104f, 44f, 0.8f, 1f), floatArrayOf(30f, 48f, 0.9f, 1f),
    floatArrayOf(160f, 72f, 1.1f, 1f), floatArrayOf(130f, 92f, 0.8f, 1f), floatArrayOf(152f, 118f, 1.3f, 1f),
    floatArrayOf(120f, 64f, 0.7f, 1f), floatArrayOf(84f, 58f, 0.9f, 0.7f), floatArrayOf(56f, 40f, 0.7f, 0.7f),
  )
  val paint = fill(colour)
  val sy = h / 176f
  // Side by side copies of the pattern on wide widgets, every other one mirrored.
  val repeats = maxOf(1, Math.round(w / h))
  val copyWidth = w / repeats
  for (copy in 0 until repeats) {
    for ((x, y, r, a) in base) {
      paint.alpha = (a * 255).toInt()
      val fx = if (copy % 2 == 1) 176f - x else x
      val cx = copy * copyWidth + fx * copyWidth / 176f
      if (skip?.invoke(cx, y * sy) == true) continue
      drawCircle(cx, y * sy, r, paint)
    }
  }
}

/** The moon: a crescent centred at ([cx], [cy]). */
internal fun Canvas.moon(cx: Float, cy: Float, r: Float, colour: Int, sky: Int) {
  drawCircle(cx, cy, r, fill(colour))
  drawCircle(cx + r * 0.47f, cy - r * 0.4f, r * 0.87f, fill(sky))
}

/** A rounded rectangle path, with only the top corners rounded when [topOnly]. */
internal fun rounded(rect: RectF, r: Float, topOnly: Boolean = false): Path = Path().apply {
  val radii = if (topOnly) floatArrayOf(r, r, r, r, 0f, 0f, 0f, 0f) else FloatArray(8) { r }
  addRoundRect(rect, radii, Path.Direction.CW)
}
