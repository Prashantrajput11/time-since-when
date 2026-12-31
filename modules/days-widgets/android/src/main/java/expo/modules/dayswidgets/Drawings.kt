package expo.modules.dayswidgets

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.media.ExifInterface
import android.net.Uri
import android.util.LruCache
import java.io.File
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * The few shapes Glance can't make from boxes and text: Orbit's ring, Journey's grid,
 * Ticket's stripe and tear line. Each is white on transparent, so the widget tints it
 * (one bitmap serves light and dark), and small: drawn only when a widget updates.
 */
internal object Drawings {
  /** No bitmap edge is longer than this, whatever the screen. */
  private const val MAX_PX = 480

  fun px(context: Context, dp: Float): Int = (dp * context.resources.displayMetrics.density).roundToInt().coerceIn(1, MAX_PX)

  /** Pixels for a [width] × [height] dp shape, scaled down together so it keeps its shape. */
  fun px(context: Context, width: Float, height: Float): Pair<Int, Int> {
    val density = context.resources.displayMetrics.density
    val scale = min(density, MAX_PX / max(width, height).coerceAtLeast(1f))
    return (width * scale).roundToInt().coerceAtLeast(1) to (height * scale).roundToInt().coerceAtLeast(1)
  }

  private fun canvas(width: Int, height: Int): Pair<Bitmap, Canvas> {
    val bitmap = Bitmap.createBitmap(width.coerceIn(1, MAX_PX), height.coerceIn(1, MAX_PX), Bitmap.Config.ARGB_8888)
    return bitmap to Canvas(bitmap)
  }

  private fun stroke(width: Float) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeWidth = width
    strokeCap = Paint.Cap.ROUND
    color = android.graphics.Color.WHITE
  }

  private fun fill() = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
    color = android.graphics.Color.WHITE
  }

  /** Orbit's track: a full ring, dashed when there's no progress to show. */
  fun ring(size: Int, strokeWidth: Float, dashed: Boolean): Bitmap {
    val (bitmap, canvas) = canvas(size, size)
    val inset = strokeWidth / 2 + 1
    val paint = stroke(strokeWidth)
    if (dashed) {
      // About 28 dashes round the ring, whatever its size.
      val circumference = (Math.PI * (size - 2 * inset)).toFloat()
      val dash = circumference / 28
      paint.pathEffect = DashPathEffect(floatArrayOf(dash * 0.35f, dash * 0.65f), 0f)
      paint.strokeCap = Paint.Cap.ROUND
    }
    canvas.drawOval(RectF(inset, inset, size - inset, size - inset), paint)
    return bitmap
  }

  /** Orbit's progress: an arc clockwise from twelve o'clock. Empty for 0. */
  fun arc(size: Int, strokeWidth: Float, progress: Double): Bitmap {
    val (bitmap, canvas) = canvas(size, size)
    val sweep = (progress.coerceIn(0.0, 1.0) * 360).toFloat()
    if (sweep > 0f) {
      val inset = strokeWidth / 2 + 1
      val oval = RectF(inset, inset, size - inset, size - inset)
      if (sweep >= 360f) canvas.drawOval(oval, stroke(strokeWidth)) else canvas.drawArc(oval, -90f, sweep, false, stroke(strokeWidth))
    }
    return bitmap
  }

  /**
   * Journey's grid of [columns] × [rows] dots, row by row from the top left. With
   * [filled] only the first that many are drawn, solid; otherwise every dot, as a
   * ring, to sit underneath.
   */
  fun grid(width: Int, height: Int, columns: Int, rows: Int, filled: Int?): Bitmap {
    val (bitmap, canvas) = canvas(width, height)
    val cell = min(bitmap.width.toFloat() / columns, bitmap.height.toFloat() / rows)
    val radius = cell * 0.34f
    // Centred in whatever room is left over.
    val left = (bitmap.width - cell * columns) / 2
    val top = (bitmap.height - cell * rows) / 2
    val solid = fill()
    val ring = stroke(max(1f, cell * 0.08f))
    for (index in 0 until columns * rows) {
      if (filled != null && index >= filled) break
      val x = left + (index % columns + 0.5f) * cell
      val y = top + (index / columns + 0.5f) * cell
      if (filled != null) canvas.drawCircle(x, y, radius, solid) else canvas.drawCircle(x, y, radius - ring.strokeWidth / 2, ring)
    }
    return bitmap
  }

  /** Journey's strip for list rows: [cells] short bars, the first [filled] solid. */
  fun strip(width: Int, height: Int, cells: Int, filled: Int?): Bitmap {
    val (bitmap, canvas) = canvas(width, height)
    val gap = bitmap.width / (cells * 4f)
    val bar = (bitmap.width - gap * (cells - 1)) / cells
    val solid = fill()
    val outline = stroke(max(1f, bitmap.height * 0.12f)).apply { strokeCap = Paint.Cap.BUTT }
    for (index in 0 until cells) {
      if (filled != null && index >= filled) break
      val x = index * (bar + gap)
      val rect = RectF(x, 0f, x + bar, bitmap.height.toFloat())
      val corner = bitmap.height / 2f
      if (filled != null) {
        canvas.drawRoundRect(rect, corner, corner, solid)
      } else {
        val half = outline.strokeWidth / 2
        canvas.drawRoundRect(RectF(rect.left + half, rect.top + half, rect.right - half, rect.bottom - half), corner, corner, outline)
      }
    }
    return bitmap
  }

  /**
   * Ticket's printed stripe: bars of a fixed, made-up pattern. Decoration only: it
   * encodes nothing (no title, no date), and no scanner can read it.
   */
  fun barcode(width: Int, height: Int): Bitmap {
    val (bitmap, canvas) = canvas(width, height)
    val pattern = intArrayOf(2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 1, 2, 1, 3, 1, 2, 2)
    val units = pattern.sum() + pattern.size
    val unit = bitmap.height.toFloat() / units
    val paint = fill()
    var y = 0f
    pattern.forEachIndexed { index, weight ->
      val h = weight * unit
      // Bars and gaps take turns; bars down the side of the stub.
      if (index % 2 == 0) canvas.drawRect(0f, y, bitmap.width.toFloat(), y + h, paint)
      y += h + unit * 1.0f
    }
    return bitmap
  }

  /** Ticket's tear line: a column of small dots. */
  fun perforation(width: Int, height: Int): Bitmap {
    val (bitmap, canvas) = canvas(width, height)
    val radius = bitmap.width / 2f
    val step = radius * 3.2f
    val count = max(1, (bitmap.height / step).toInt())
    val top = (bitmap.height - (count - 1) * step) / 2
    val paint = fill()
    for (i in 0 until count) canvas.drawCircle(radius, top + i * step, radius * 0.8f, paint)
    return bitmap
  }
}

/**
 * Cover photos for Memories, scaled down to what a widget needs: the full photo would
 * be too big for the home screen to accept. Only files in the app's own storage, as
 * the app keeps them (src/features/events/cover-images.ts); the widget hands the home
 * screen pixels, never the file's path.
 */
internal object Photos {
  private val cache = object : LruCache<String, Bitmap>(6 * 1024 * 1024) {
    override fun sizeOf(key: String, value: Bitmap) = value.byteCount
  }

  /** The photo at [uri], its longer side at most [maxPx]; null if it's missing, unreadable or not the app's. */
  fun load(context: Context, uri: String, maxPx: Int): Bitmap? =
    runCatching {
      val path = Uri.parse(uri).path ?: return null
      val file = File(path).canonicalFile
      val own = context.filesDir.canonicalFile
      if (!file.path.startsWith(own.path + File.separator) || !file.isFile) return null
      val key = "${file.path}|$maxPx|${file.lastModified()}"
      cache.get(key)?.let { return it }

      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(file.path, bounds)
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
      var sample = 1
      while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxPx) sample *= 2
      val decoded = BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = sample }) ?: return null

      val scale = min(1f, maxPx.toFloat() / max(decoded.width, decoded.height))
      val matrix = Matrix().apply {
        postScale(scale, scale)
        postRotate(rotation(file.path))
      }
      val bitmap = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
      if (bitmap !== decoded) decoded.recycle()
      cache.put(key, bitmap)
      bitmap
    }.getOrNull()

  /** Photos straight off a camera can be stored sideways, with their turn written in EXIF. */
  private fun rotation(path: String): Float =
    when (runCatching { ExifInterface(path).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL) }.getOrNull()) {
      ExifInterface.ORIENTATION_ROTATE_90 -> 90f
      ExifInterface.ORIENTATION_ROTATE_180 -> 180f
      ExifInterface.ORIENTATION_ROTATE_270 -> 270f
      else -> 0f
    }
}
