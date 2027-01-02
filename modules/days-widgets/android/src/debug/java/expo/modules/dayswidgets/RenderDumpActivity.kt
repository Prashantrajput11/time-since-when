package expo.modules.dayswidgets

import android.app.Activity
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Bundle
import java.io.File

/**
 * Debug builds only. Draws every design at every size, with sample days, into contact
 * sheets in the app's external files folder, and the widget picker's previews:
 *
 *   adb shell am start -n <package>/expo.modules.dayswidgets.RenderDumpActivity
 *   adb pull /sdcard/Android/data/<package>/files/renders
 */
class RenderDumpActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val out = File(getExternalFilesDir(null), "renders").apply {
      deleteRecursively()
      mkdirs()
    }
    val today = CivilDay.today()
    val words = AndroidWords()
    fun view(item: WidgetItem) = describe(item, today, words)

    val goa = view(WidgetItem("event:goa", ItemKind.COUNTDOWN, "Goa trip", dates = listOf(today + 30), from = today - 22))
    val long = view(WidgetItem("event:maya", ItemKind.SINCE, "Maya's 30th birthday party weekend", start = today - 1234))
    val now = view(WidgetItem("event:now", ItemKind.COUNTDOWN, "Anniversary", dates = listOf(today), from = today - 300))
    val streak = view(WidgetItem("activity:gym", ItemKind.ACTIVITY, "Gym", lastDone = today - 1, due = today + 1, recent = listOf(today - 1, today - 2, today - 4, today - 5, today - 6)))

    val sizes = listOf("2x2" to (176f to 176f), "1x1" to (80f to 80f), "2x1" to (176f to 80f), "4x1" to (368f to 80f), "4x2" to (368f to 176f), "2x3" to (176f to 270f))
    for ((name, wh) in sizes) {
      sheet(File(out, "sheet-$name.png"), wh.first, wh.second, Template.entries.map { it to WidgetStyle(template = it) }, goa, today, words)
    }
    sheet(File(out, "sheet-2x2-long.png"), 176f, 176f, Template.entries.map { it to WidgetStyle(template = it) }, long, today, words)
    sheet(File(out, "sheet-2x2-today.png"), 176f, 176f, Template.entries.map { it to WidgetStyle(template = it) }, now, today, words)
    sheet(File(out, "sheet-2x2-activity.png"), 176f, 176f, Template.entries.map { it to WidgetStyle(template = it) }, streak, today, words)
    sheet(
      File(out, "sheet-2x2-options.png"), 176f, 176f,
      Template.entries.mapIndexed { i, t ->
        t to WidgetStyle(template = t, colour = StudioColour.entries[i % StudioColour.entries.size], sticker = Sticker.entries[1 + i % 5], font = StudioFont.entries[i % StudioFont.entries.size])
      },
      goa, today, words,
    )

    // The journey and the list.
    val fonts = StudioFonts.get(this)
    listOf("4x1" to (368f to 80f), "4x2" to (368f to 176f), "3x1" to (270f to 80f)).forEach { (name, wh) ->
      val scenes = listOf(goa, long, now, streak).mapIndexed { i, v -> sceneFor(this, v, WidgetStyle(colour = StudioColour.entries[i * 2], sticker = Sticker.entries[i % 6]), today, words) }
      grid(File(out, "journey-$name.png"), wh.first, wh.second, 2, scenes.size) { i, c, w, h -> drawSingle(c, WidgetSize.MEDIUM, scenes[i], w, h) }
    }
    val rows = listOf(goa, now, streak, long).map { poster(it, Template.TEAROFF, today, words) to StudioColour.entries[it.item.title.length % 10].argb }
    listOf("4x2" to (368f to 176f), "4x3" to (368f to 270f)).forEach { (name, wh) ->
      grid(File(out, "list-$name.png"), wh.first, wh.second, 2, 2) { i, c, w, h -> ListArt.draw(c, fonts, rows + listOf(null), i == 1, "Coming up", w, h) }
    }
    grid(File(out, "messages.png"), 176f, 176f, 3, 3) { i, c, w, h ->
      when (i) {
        0 -> MessageArt.draw(c, fonts, "Days Tracker", "Open the app once to see your days here.", w, h)
        1 -> MessageArt.draw(c, fonts, "Nothing here yet", "Add a countdown, since day or activity.", w, h)
        else -> MessageArt.draw(c, fonts, "No longer here", "It was deleted or archived. Tap to choose another.", w, h)
      }
    }

    // The widget picker's previews, at 3× for sharp scaling.
    preview(File(out, "days_widgets_preview_small.png"), 176f, 176f) { c, w, h -> drawSingle(c, WidgetSize.SMALL, sceneFor(this, goa, WidgetStyle(), today, words), w, h) }
    preview(File(out, "days_widgets_preview_medium.png"), 368f, 80f) { c, w, h -> drawSingle(c, WidgetSize.MEDIUM, sceneFor(this, goa, WidgetStyle(colour = StudioColour.CORAL), today, words), w, h) }
    preview(File(out, "days_widgets_preview_large.png"), 368f, 176f) { c, w, h -> ListArt.draw(c, fonts, rows.take(3), false, "Coming up", w, h) }
    finish()
  }

  private fun sheet(file: File, w: Float, h: Float, styles: List<Pair<Template, WidgetStyle>>, view: ItemView, today: Long, words: Words) {
    val scenes = styles.map { (_, style) -> sceneFor(this, view, style, today, words) }
    val columns = if (w > 250f) 2 else 4
    grid(file, w, h, columns, scenes.size) { i, c, cw, ch -> PosterArt.draw(c, scenes[i], cw, ch) }
  }

  /** [count] drawings of [w] × [h] dp in a grid on the studio's stage colour, at 2 px per dp. */
  private fun grid(file: File, w: Float, h: Float, columns: Int, count: Int, draw: (Int, Canvas, Float, Float) -> Unit) {
    val scale = 2f
    val gap = 16f
    val rows = (count + columns - 1) / columns
    val sheetW = (columns * (w + gap) + gap) * scale
    val sheetH = (rows * (h + gap) + gap) * scale
    val bitmap = Bitmap.createBitmap(sheetW.toInt(), sheetH.toInt(), Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    canvas.drawColor(0xFF2F2823.toInt())
    canvas.scale(scale, scale)
    for (i in 0 until count) {
      val x = gap + (i % columns) * (w + gap)
      val y = gap + (i / columns) * (h + gap)
      canvas.save()
      canvas.translate(x, y)
      WidgetPictures.drawRounded(canvas, w, h, 22f) { cw, ch -> draw(i, this, cw, ch) }
      canvas.restore()
    }
    save(bitmap, file)
  }

  private fun preview(file: File, w: Float, h: Float, draw: (Canvas, Float, Float) -> Unit) {
    val scale = 3f
    val bitmap = Bitmap.createBitmap((w * scale).toInt(), (h * scale).toInt(), Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    canvas.scale(scale, scale)
    WidgetPictures.drawRounded(canvas, w, h, 22f) { cw, ch -> draw(this, cw, ch) }
    save(bitmap, file)
  }

  private fun save(bitmap: Bitmap, file: File) {
    file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
    bitmap.recycle()
  }
}
