package expo.modules.dayswidgets

import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.text.TextPaint

/*
 * Each design at the small sizes ("One look, every size" on the studio canvas):
 * a 1 × 1 tile with just the number, and a one-row strip with the number in a block
 * and the title beside it (plus the unit and a progress bar on the widest).
 */
internal object SmallArt {
  /** The 1 × 1 tile, drawn on an 80 dp square (the shorter side). */
  fun tiny(canvas: Canvas, scene: Scene, w: Float, h: Float) {
    val k = minOf(w, h) / 80f
    canvas.save()
    canvas.scale(k, k)
    canvas.tinyTile(scene, w / k, h / k)
    canvas.restore()
  }

  /** The strip, drawn 80 dp tall. */
  fun strip(canvas: Canvas, scene: Scene, w: Float, h: Float) {
    val k = h / 80f
    canvas.save()
    canvas.scale(k, k)
    canvas.stripRow(scene, w / k, 80f)
    canvas.restore()
  }
}

private val CENTER = Paint.Align.CENTER

/** Draws [text] centred in [area] with [p], shrunk to fit. */
private fun Canvas.centred(text: String, area: RectF, p: TextPaint, lh: Float = 0.9f) {
  val t = p.fit(text, area.width() - 8f)
  label(t, area.centerX(), area.centerY() - p.box(lh) / 2f, p, lh, CENTER)
}

private fun shortMonth(p: Poster) = p.month.take(3)

private fun Canvas.tinyTile(s: Scene, w: Float, h: Float) {
  val p = s.poster
  val all = RectF(0f, 0f, w, h)
  when (s.template) {
    Template.TEAROFF -> {
      drawRect(all, fill(Hue.CREAM))
      drawRect(0f, 0f, w, 20f, fill(s.colour))
      val month = pen(s.fonts.bold, 8f, s.onColour, 0.16f)
      label(month.fit(shortMonth(p), w - 8f), w / 2f, (20f - month.box()) / 2f, month, align = CENTER)
      centred(p.number, RectF(0f, 20f, w, h), s.number(s.fonts.numbers, 42f, Hue.INK), 1f)
    }
    Template.FLIP -> {
      drawRect(all, fill(Hue.FLIP))
      val tile = RectF(8f, 8f, w - 8f, h - 8f)
      drawRoundRect(tile, 8f, 8f, fill(Hue.FLIP_TILE))
      centred(p.number, tile, s.number(s.fonts.numbers, 40f, Hue.LIGHT_TEXT), 1f)
      drawRect(tile.left, tile.centerY() - 1f, tile.right, tile.centerY() + 1f, fill(Hue.FLIP))
    }
    Template.PAPER -> {
      drawRect(all, fill(0xFFF3EEE6.toInt()))
      centred(p.number, RectF(0f, 0f, w, h - 10f), s.number(s.fonts.serif, 46f, Hue.INK), 0.9f)
      drawRect(w / 2f - 9f, h - 16f, w / 2f + 9f, h - 14f, fill(s.colour))
    }
    Template.RING -> {
      drawRect(all, fill(Hue.CREAM))
      val r = minOf(w, h) / 2f - 9f
      ring(w / 2f, h / 2f, r, 6f, p.progress, Hue.TRACK, s.colour)
      centred(p.number, RectF(w / 2f - r + 6f, h / 2f - r, w / 2f + r - 6f, h / 2f + r), s.number(s.fonts.numbers, 26f, Hue.INK), 1f)
    }
    Template.STAMP -> {
      drawRect(all, fill(s.colour))
      val num = s.number(s.fonts.numbers, 64f, s.onColour, -0.04f)
      val text = num.fit(p.number, w - 4f)
      label(text, w + 4f, h + 10f - num.box(0.8f), num, 0.8f, Paint.Align.RIGHT)
    }
    Template.STRIPES -> {
      val light = Tone.mix(s.colour, Hue.WHITE, 0.7f)
      drawRect(all, stripes(s.colour, light, 8f))
      val card = RectF(9f, 9f, w - 9f, h - 9f)
      drawRoundRect(card, 12f, 12f, fill(Hue.FLIP))
      val colour = if (Tone.contrast(s.colour, Hue.FLIP) >= 3.0) s.colour else light
      centred(p.number, card, s.number(s.fonts.numbers, 30f, colour))
    }
    Template.PHOTO -> {
      picture(s.photo, all) { sw, sh -> sunsetScene(sw, sh) }
      drawRect(0f, h * 0.35f, w, h, fade(h * 0.35f, h, 0x0014100C, 0xB814100C.toInt()))
      val num = s.number(s.fonts.numbers, 34f, Hue.WHITE)
      label(num.fit(p.number, w - 16f), 9f, h - 8f - num.box(0.88f), num, 0.88f)
    }
    Template.POLAROID -> {
      drawRect(all, fill(Hue.TRACK))
      save()
      rotate(-5f, w / 2f, h / 2f)
      val frame = RectF(w / 2f - 30f, h / 2f - 33f, w / 2f + 30f, h / 2f + 33f)
      drawRoundRect(frame, 2f, 2f, shadowed(Hue.WHITE, 4f, 3f, 0x4D000000))
      picture(s.photo, RectF(frame.left + 4f, frame.top + 4f, frame.right - 4f, frame.top + 42f)) { sw, sh -> mountainScene(sw, sh) }
      centred(p.number, RectF(frame.left, frame.top + 42f, frame.right, frame.bottom), pen(s.fonts.hand, 20f, Hue.INK), 1f)
      restore()
    }
    Template.GIFTTAG -> {
      val bg = Tone.mix(s.colour, Hue.CREAM, 0.86f)
      drawRect(all, fill(bg))
      val tw = 54f
      val th = 54f
      val left = (w - tw) / 2f
      val top = (h - th) / 2f + 2f
      val tag = Path().apply {
        moveTo(left + tw * 0.24f, top)
        lineTo(left + tw * 0.76f, top)
        lineTo(left + tw, top + th * 0.22f)
        lineTo(left + tw, top + th)
        lineTo(left, top + th)
        lineTo(left, top + th * 0.22f)
        close()
      }
      drawPath(tag, fill(s.colour))
      drawCircle(left + tw / 2f, top + 7f, 3f, fill(bg))
      centred(p.number, RectF(left, top + 12f, left + tw, top + th), s.number(s.fonts.numbers, 26f, s.onColour))
    }
    Template.BUNTING -> {
      drawRect(all, fill(Hue.CREAM))
      bunting(w, 5f, 6f, 13f, 0xFF5A544C.toInt())
      centred(p.number, RectF(0f, 22f, w, h), s.number(s.fonts.numbers, 38f, Hue.INK))
    }
    Template.BOARDING -> {
      drawRect(all, fill(s.colour))
      val ticket = RectF(7f, 7f, w - 7f, h - 7f)
      drawRoundRect(ticket, 10f, 10f, fill(Hue.CREAM))
      val kicker = pen(s.fonts.mono, 7f, Tone.readable(s.colour, Hue.CREAM), 0.08f)
      label(kicker.fit(p.to, ticket.width() - 10f), ticket.centerX(), ticket.top + 6f, kicker, align = CENTER)
      centred(p.number, RectF(ticket.left, ticket.top + 14f, ticket.right, ticket.bottom), s.number(s.fonts.numbers, 32f, Hue.INK))
    }
    Template.POSTCARD -> {
      val bg = 0xFFF3EAD8.toInt()
      drawRect(all, fill(bg))
      drawRect(w - 22f, 8f, w - 8f, 25f, fill(Hue.CREAM))
      drawCircle(w - 15f, 15f, 3.5f, fill(s.colour))
      val num = s.number(s.fonts.serif, 46f, Tone.readable(s.colour, bg))
      label(num.fit(p.number, w - 16f), 9f, h - 8f - num.box(0.86f), num, 0.86f)
    }
    Template.HEARTS -> {
      val bg = Tone.mix(s.colour, Hue.CREAM, 0.86f)
      drawRect(all, fill(bg))
      heart(w / 2f - 32f, h / 2f - 29f, 64f, Tone.mix(s.colour, Hue.CREAM, 0.7f))
      val dark = Tone.readable(Tone.mix(s.colour, Hue.INK, 0.35f), bg, 4.5)
      centred(p.number, RectF(w / 2f - 26f, h / 2f - 24f, w / 2f + 26f, h / 2f + 14f), s.number(s.fonts.numbers, 28f, dark))
    }
    Template.NIGHT -> {
      drawRect(all, fill(Hue.NIGHT))
      stars(w * 2.2f, h * 2.2f, Hue.MOON)
      moon(w - 17f, 17f, 7f, Hue.MOON, Hue.NIGHT)
      val num = s.number(s.fonts.numbers, 38f, Hue.MOON)
      label(num.fit(p.number, w - 16f), 9f, h - 8f - num.box(0.86f), num, 0.86f)
    }
    Template.SUNNY -> {
      sunburst(w, h, 0xFFF2C230.toInt(), 0xFFF7D35C.toInt())
      val card = RectF(10f, 10f, w - 10f, h - 10f)
      drawRoundRect(card, 10f, 10f, shadowed(Hue.CREAM, 4f, 3f, 0x666E6020))
      drawPath(rounded(RectF(card.left, card.top, card.right, card.top + 9f), 10f, topOnly = true), fill(s.colour))
      centred(p.number, RectF(card.left, card.top + 9f, card.right, card.bottom), s.number(s.fonts.numbers, 30f, Hue.INK))
    }
    Template.STREAK -> {
      drawRect(all, fill(s.colour))
      centred(p.number, RectF(0f, 0f, w, h - 14f), s.number(s.fonts.numbers, 40f, s.onColour), 0.86f)
      val size = 6f
      val gap = 2.5f
      val row = 7 * size + 6 * gap
      p.week.forEachIndexed { i, done ->
        val x = (w - row) / 2f + i * (size + gap)
        drawRoundRect(x, h - 14f, x + size, h - 14f + size, 2f, 2f, fill(if (done) s.onColour else Tone.withAlpha(s.onColour, 0.25f)))
      }
    }
  }
}

/** What fills the right of a strip on the widest sizes. */
private enum class Side { BAR, WEEK }

/** The title and its line beside a strip's number block; on the widest, the unit and progress too. */
private fun Canvas.stripText(
  s: Scene,
  x: Float,
  right: Float,
  ink: Int,
  secondary: Int,
  track: Int,
  barColour: Int,
  side: Side = Side.BAR,
  title: TextPaint = s.title(s.fonts.semibold, 14f, ink),
  titleText: String = s.poster.title,
  sub: TextPaint = pen(s.fonts.regular, 11f, secondary),
) {
  val p = s.poster
  val long = right - x >= 200f
  var textRight = right
  if (long) {
    title.textSize *= 15f / 14f
    sub.textSize *= 12f / 11f
    val unitPen = pen(s.fonts.regular, 11f, secondary)
    val colW = 96f
    val showBar = side == Side.WEEK || p.progress != null
    val unit = unitPen.fit(p.shortUnit, colW)
    val barHeight = if (side == Side.WEEK) 9f else 5f
    val height = unitPen.box() + (if (showBar) 6f + barHeight else 0f)
    val top = 40f - height / 2f
    label(unit, right, top, unitPen, align = Paint.Align.RIGHT)
    if (showBar) {
      val y = top + unitPen.box() + 6f
      if (side == Side.WEEK) {
        val size = 9f
        val gap = (colW - 7 * size) / 6f
        p.week.forEachIndexed { i, done ->
          val bx = right - colW + i * (size + gap)
          drawRoundRect(bx, y, bx + size, y + size, 3f, 3f, fill(if (done) barColour else track))
        }
      } else {
        bar(right - colW, y, colW, 5f, p.progress ?: 0f, track, barColour)
      }
    }
    textRight = right - colW - 14f
  }
  val subText = if (long) p.line else listOf(p.shortUnit, p.shortDate).filter(String::isNotEmpty).joinToString(" · ")
  val t = title.fit(titleText, textRight - x)
  val st = sub.fit(subText, textRight - x)
  val height = title.box() + 2f + sub.box()
  val top = 40f - height / 2f
  label(t, x, top, title)
  label(st, x, top + title.box() + 2f, sub)
}

/** The number's text and the width of its block, between [min] and [max]. */
private fun numberBlock(p: TextPaint, text: String, min: Float, max: Float): Pair<String, Float> {
  val t = p.fit(text, max - 16f)
  return t to maxOf(min, p.measureText(t) + 20f)
}

private fun Canvas.stripRow(s: Scene, w: Float, h: Float) {
  val p = s.poster
  val all = RectF(0f, 0f, w, h)
  val maxBlock = w * 0.42f
  when (s.template) {
    Template.TEAROFF -> {
      drawRect(all, fill(Hue.CREAM))
      val num = s.number(s.fonts.numbers, 40f, Hue.INK)
      val (text, bw) = numberBlock(num, p.number, 64f, maxBlock)
      drawRect(0f, 0f, bw, 20f, fill(s.colour))
      val month = pen(s.fonts.bold, 8f, s.onColour, 0.16f)
      label(month.fit(shortMonth(p), bw - 8f), bw / 2f, (20f - month.box()) / 2f, month, align = CENTER)
      centred(text, RectF(0f, 20f, bw, h), num, 1f)
      vertical(bw, 0f, h, dashes(Hue.DASH, 1.5f))
      stripText(s, bw + 13f, w - 16f, Hue.INK, Hue.GREY, Hue.TRACK, s.colour)
    }
    Template.FLIP -> {
      drawRect(all, fill(Hue.FLIP))
      val num = s.number(s.fonts.numbers, 40f, Hue.LIGHT_TEXT)
      val (text, bw) = numberBlock(num, p.number, 60f, maxBlock)
      val tile = RectF(8f, 8f, 8f + bw, h - 8f)
      drawRoundRect(tile, 9f, 9f, fill(Hue.FLIP_TILE))
      centred(text, tile, num, 1f)
      drawRect(tile.left, tile.centerY() - 1f, tile.right, tile.centerY() + 1f, fill(Hue.FLIP))
      stripText(s, tile.right + 14f, w - 16f, Hue.LIGHT_TEXT, Hue.MUTED, Hue.FLIP_TILE, Hue.LIGHT_TEXT)
    }
    Template.PAPER -> {
      drawRect(all, fill(0xFFF3EEE6.toInt()))
      val num = s.number(s.fonts.serif, 50f, Hue.INK)
      val text = num.fit(p.number, maxBlock)
      label(text, 16f, (h - num.box(0.9f)) / 2f, num, 0.9f)
      val x = 16f + num.measureText(text) + 12f
      drawRect(x, 26f, x + 2f, 54f, fill(s.colour))
      stripText(s, x + 14f, w - 16f, Hue.INK, Hue.GREY, Hue.TRACK, s.colour)
    }
    Template.RING -> {
      drawRect(all, fill(Hue.CREAM))
      ring(12f + 28f, 40f, 26f, 6f, p.progress, Hue.TRACK, s.colour)
      centred(p.number, RectF(18f, 18f, 62f, 62f), s.number(s.fonts.numbers, 20f, Hue.INK), 1f)
      stripText(s, 12f + 56f + 14f, w - 16f, Hue.INK, Hue.GREY, Hue.TRACK, s.colour)
    }
    Template.STAMP -> {
      drawRect(all, fill(s.colour))
      val num = s.number(s.fonts.numbers, 66f, s.onColour, -0.04f)
      val text = num.fit(p.number, maxBlock)
      label(text, 12f, h + 12f - num.box(0.8f), num, 0.8f)
      stripText(s, 12f + num.measureText(text) + 14f, w - 16f, s.onColour, Tone.withAlpha(s.onColour, 0.85f), Tone.withAlpha(s.onColour, 0.3f), s.onColour, title = s.title(s.fonts.bold, 14f, s.onColour))
    }
    Template.STRIPES -> {
      val light = Tone.mix(s.colour, Hue.WHITE, 0.7f)
      drawRect(all, stripes(s.colour, light, 10f))
      val card = RectF(7f, 7f, w - 7f, h - 7f)
      drawRoundRect(card, 14f, 14f, fill(Hue.FLIP))
      val colour = if (Tone.contrast(s.colour, Hue.FLIP) >= 3.0) s.colour else light
      val num = s.number(s.fonts.numbers, 38f, colour)
      val text = num.fit(p.number, maxBlock)
      label(text, 20f, (h - num.box(0.9f)) / 2f, num, 0.9f)
      stripText(s, 20f + num.measureText(text) + 14f, w - 20f, Hue.LIGHT_TEXT, 0xFFB3A89C.toInt(), Hue.FLIP_TILE, colour)
    }
    Template.PHOTO -> {
      picture(s.photo, all) { sw, sh -> sunsetScene(sw, sh) }
      drawRect(all, Paint().apply { shader = LinearGradient(0f, 0f, w, 0f, 0xC014100C.toInt(), 0x3014100C, Shader.TileMode.CLAMP) })
      val num = s.number(s.fonts.numbers, 42f, Hue.WHITE)
      val text = num.fit(p.number, maxBlock)
      label(text, 14f, (h - num.box(0.88f)) / 2f, num, 0.88f)
      stripText(s, 14f + num.measureText(text) + 14f, w - 16f, Hue.WHITE, Tone.withAlpha(Hue.WHITE, 0.85f), Tone.withAlpha(Hue.WHITE, 0.3f), Hue.WHITE)
    }
    Template.POLAROID -> {
      drawRect(all, fill(Hue.TRACK))
      save()
      rotate(-5f, 38f, 40f)
      val frame = RectF(14f, 11f, 62f, 69f)
      drawRoundRect(frame, 2f, 2f, shadowed(Hue.WHITE, 4f, 3f, 0x4D000000))
      picture(s.photo, RectF(frame.left + 4f, frame.top + 4f, frame.right - 4f, frame.top + 42f)) { sw, sh -> mountainScene(sw, sh) }
      restore()
      stripText(s, 78f, w - 16f, Hue.INK, Hue.GREY, Tone.mix(Hue.TRACK, Hue.INK, 0.12f), Hue.INK, title = pen(s.fonts.hand, 22f, Hue.INK), titleText = p.caption)
    }
    Template.GIFTTAG -> {
      val bg = Tone.mix(s.colour, Hue.CREAM, 0.86f)
      val dark = Tone.readable(Tone.mix(s.colour, Hue.INK, 0.35f), bg, 4.5)
      drawRect(all, fill(bg))
      val left = 12f
      val top = 14f
      val tw = 54f
      val th = 52f
      val tag = Path().apply {
        moveTo(left + tw * 0.24f, top)
        lineTo(left + tw * 0.76f, top)
        lineTo(left + tw, top + th * 0.22f)
        lineTo(left + tw, top + th)
        lineTo(left, top + th)
        lineTo(left, top + th * 0.22f)
        close()
      }
      drawPath(tag, fill(s.colour))
      drawCircle(left + tw / 2f, top + 7f, 3f, fill(bg))
      centred(p.number, RectF(left, top + 12f, left + tw, top + th), s.number(s.fonts.numbers, 26f, s.onColour))
      stripText(s, left + tw + 14f, w - 16f, dark, Tone.withAlpha(dark, 0.8f), Tone.mix(s.colour, Hue.CREAM, 0.7f), s.colour)
    }
    Template.BUNTING -> {
      drawRect(all, fill(Hue.CREAM))
      bunting(w, 3f, 4f, 11f, 0xFF5A544C.toInt())
      val num = s.number(s.fonts.numbers, 40f, Hue.INK)
      val text = num.fit(p.number, maxBlock)
      label(text, 16f, 18f + (h - 18f - num.box(0.88f)) / 2f, num, 0.88f)
      stripText(s, 16f + num.measureText(text) + 14f, w - 16f, Hue.INK, Hue.GREY, Hue.TRACK, s.colour, title = s.title(s.fonts.bold, 14f, Hue.INK))
    }
    Template.BOARDING -> {
      drawRect(all, fill(s.colour))
      val ticket = RectF(6f, 6f, w - 6f, h - 6f)
      drawRoundRect(ticket, 12f, 12f, fill(Hue.CREAM))
      val kicker = pen(s.fonts.mono, 8f, Hue.GREY, 0.08f)
      val num = s.number(s.fonts.numbers, 32f, Hue.INK)
      val (text, bw) = numberBlock(num, p.number, 70f, maxBlock)
      val blockH = kicker.box() + 2f + num.box(0.9f)
      val top = (h - blockH) / 2f
      label(kicker.fit(p.kicker, bw - 12f), 6f + bw / 2f, top, kicker, align = CENTER)
      label(text, 6f + bw / 2f, top + kicker.box() + 2f, num, 0.9f, CENTER)
      val dx = 6f + bw
      vertical(dx, 14f, h - 14f, dashes(Hue.DASH, 1.5f))
      drawCircle(dx, 6f, 6f, fill(s.colour))
      drawCircle(dx, h - 6f, 6f, fill(s.colour))
      stripText(s, dx + 14f, w - 18f, Hue.INK, Hue.GREY, Hue.TRACK, s.colour, sub = pen(s.fonts.mono, 10f, Hue.GREY))
    }
    Template.POSTCARD -> {
      val bg = 0xFFF3EAD8.toInt()
      drawRect(all, fill(bg))
      val num = s.number(s.fonts.serif, 54f, Tone.readable(s.colour, bg))
      val text = num.fit(p.number, maxBlock)
      label(text, 16f, (h - num.box(0.86f)) / 2f, num, 0.86f)
      stripText(s, 16f + num.measureText(text) + 14f, w - 16f, Hue.INK, Hue.BROWN, Tone.mix(bg, Hue.BROWN, 0.2f), s.colour, title = s.title(s.fonts.serif, 22f, Hue.INK))
    }
    Template.HEARTS -> {
      val bg = Tone.mix(s.colour, Hue.CREAM, 0.86f)
      val dark = Tone.readable(Tone.mix(s.colour, Hue.INK, 0.35f), bg, 4.5)
      drawRect(all, fill(bg))
      heart(10f, 13f, 60f, Tone.mix(s.colour, Hue.CREAM, 0.7f))
      centred(p.number, RectF(14f, 16f, 66f, 54f), s.number(s.fonts.numbers, 26f, dark))
      stripText(s, 80f, w - 16f, dark, Tone.withAlpha(dark, 0.8f), Tone.mix(s.colour, Hue.CREAM, 0.7f), s.colour, title = s.title(s.fonts.bold, 14f, dark))
    }
    Template.NIGHT -> {
      drawRect(all, fill(Hue.NIGHT))
      // Stars above and below the words only, so none sits on a letter.
      stars(w, h * 2.2f, Hue.MOON) { _, y -> y in 20f..62f }
      moon(w - 20f, 18f, 8f, Hue.MOON, Hue.NIGHT)
      val num = s.number(s.fonts.numbers, 42f, Hue.MOON)
      val text = num.fit(p.number, maxBlock)
      label(text, 16f, (h - num.box(0.86f)) / 2f, num, 0.86f)
      stripText(s, 16f + num.measureText(text) + 14f, w - 36f, Hue.LIGHT_TEXT, 0xFFB5D0E1.toInt(), Tone.withAlpha(Hue.WHITE, 0.2f), Hue.MOON)
    }
    Template.SUNNY -> {
      sunburst(w, h, 0xFFF2C230.toInt(), 0xFFF7D35C.toInt())
      val card = RectF(8f, 8f, w - 8f, h - 8f)
      drawRoundRect(card, 14f, 14f, shadowed(Hue.CREAM, 5f, 3f, 0x666E6020))
      drawPath(rounded(RectF(card.left, card.top, card.right, card.top + 9f), 14f, topOnly = true), fill(s.colour))
      val num = s.number(s.fonts.numbers, 36f, Hue.INK)
      val text = num.fit(p.number, maxBlock)
      label(text, 22f, 9f + (h - 9f - num.box(0.88f)) / 2f, num, 0.88f)
      stripText(s, 22f + num.measureText(text) + 14f, w - 22f, Hue.INK, Hue.GREY, Hue.TRACK, s.colour, title = s.title(s.fonts.bold, 14f, Hue.INK))
    }
    Template.STREAK -> {
      drawRect(all, fill(s.colour))
      val num = s.number(s.fonts.numbers, 46f, s.onColour)
      val text = num.fit(p.number, maxBlock)
      label(text, 16f, (h - num.box(0.86f)) / 2f, num, 0.86f)
      stripText(s, 16f + num.measureText(text) + 14f, w - 16f, s.onColour, Tone.withAlpha(s.onColour, 0.85f), Tone.withAlpha(s.onColour, 0.25f), s.onColour, Side.WEEK, title = s.title(s.fonts.medium, 14f, s.onColour))
    }
  }
}
