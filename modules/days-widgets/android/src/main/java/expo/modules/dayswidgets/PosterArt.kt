package expo.modules.dayswidgets

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.text.TextPaint

/*
 * The 16 poster designs, as the widget studio canvas draws them at 176 × 176 dp.
 * Each re-flows to the widget's real shape: [PosterArt.draw] picks the square poster
 * (any widget two cells or more each way, wide ones included), the strip (one cell
 * tall) or the tiny tile (one cell wide), see SmallArt.kt.
 */

/** One widget's content and look, ready to draw. */
internal class Scene(
  val fonts: StudioFonts,
  val poster: Poster,
  /** Already [WidgetStyle.shown]: what Pro allows. */
  val style: WidgetStyle,
  /** The photo for the photo designs; null draws their sample scene. */
  val photo: Bitmap?,
) {
  val template get() = style.template
  val colour = style.colour.argb

  /** Text on the chosen colour. */
  val onColour = Tone.on(colour, Hue.CREAM, Hue.INK)

  private val numberFace: Typeface? = when (style.font) {
    StudioFont.AUTO -> null
    StudioFont.CONDENSED -> fonts.numbers
    StudioFont.SERIF -> fonts.serif
    StudioFont.HANDWRITTEN -> fonts.hand
    StudioFont.MONO -> fonts.mono
  }

  private val numberScale = when (style.font) {
    StudioFont.SERIF -> 1.05f
    StudioFont.HANDWRITTEN -> 1.12f
    StudioFont.MONO -> 0.8f
    else -> 1f
  }

  /** The big number's pen: the design's own font unless a studio font was chosen. Words start smaller. */
  fun number(auto: Typeface, size: Float, colour: Int, spacing: Float = 0f): TextPaint {
    val wordScale = if (poster.isWord) 0.6f else 1f
    return if (numberFace == null) pen(auto, size * wordScale, colour, spacing) else pen(numberFace, size * numberScale * wordScale, colour)
  }

  /** The title's pen, following the studio font too. */
  fun title(auto: Typeface, size: Float, colour: Int): TextPaint = when (style.font) {
    StudioFont.AUTO -> pen(auto, size, colour)
    StudioFont.CONDENSED -> pen(fonts.titles, size, colour)
    StudioFont.SERIF -> pen(fonts.serif, size * 1.15f, colour)
    StudioFont.HANDWRITTEN -> pen(fonts.hand, size * 1.3f, colour)
    StudioFont.MONO -> pen(fonts.mono, size * 0.92f, colour)
  }

  /** Stickers take the chosen colour on designs that keep their own. */
  fun stickerOn(badge: Int, icon: Int): Pair<Int, Int> = if (template.paintsColour) badge to icon else colour to onColour
}

internal object PosterArt {
  /** The size every design is drawn at, in dp. */
  const val DESIGN = 176f

  /** Draws the widget into a [w] × [h] dp area of [canvas] (already scaled to dp). */
  fun draw(canvas: Canvas, scene: Scene, w: Float, h: Float) {
    when {
      w < 120f || (h < 110f && w < 150f) -> SmallArt.tiny(canvas, scene, w, h)
      h < 110f -> SmallArt.strip(canvas, scene, w, h)
      else -> poster(canvas, scene, w, h)
    }
  }

  private fun poster(canvas: Canvas, scene: Scene, w: Float, h: Float) {
    val scale = minOf(w, h) / DESIGN
    canvas.save()
    canvas.scale(scale, scale)
    val vw = w / scale
    val vh = h / scale
    with(canvas) {
      when (scene.template) {
        Template.TEAROFF -> tearoffPoster(scene, vw, vh)
        Template.FLIP -> flipPoster(scene, vw, vh)
        Template.PAPER -> paperPoster(scene, vw, vh)
        Template.RING -> ringPoster(scene, vw, vh)
        Template.STAMP -> stampPoster(scene, vw, vh)
        Template.STRIPES -> stripesPoster(scene, vw, vh)
        Template.PHOTO -> photoPoster(scene, vw, vh)
        Template.POLAROID -> polaroidPoster(scene, vw, vh)
        Template.GIFTTAG -> giftTagPoster(scene, vw, vh)
        Template.BUNTING -> buntingPoster(scene, vw, vh)
        Template.BOARDING -> boardingPoster(scene, vw, vh)
        Template.POSTCARD -> postcardPoster(scene, vw, vh)
        Template.HEARTS -> heartsPoster(scene, vw, vh)
        Template.NIGHT -> nightPoster(scene, vw, vh)
        Template.SUNNY -> sunnyPoster(scene, vw, vh)
        Template.STREAK -> streakPoster(scene, vw, vh)
      }
    }
    canvas.restore()
  }
}

private val CENTER = Paint.Align.CENTER
private val RIGHT = Paint.Align.RIGHT

private fun wide(w: Float, h: Float) = w / h >= 1.6f

private fun Canvas.stickerAt(s: Scene, cx: Float, cy: Float, size: Float, badge: Int, icon: Int) {
  val (b, i) = s.stickerOn(badge, icon)
  sticker(s.style.sticker, cx, cy, size, b, i)
}

private val Scene.hasSticker get() = style.sticker != Sticker.NONE

/** 'days to go · 1 Feb', leaving out what's empty. */
private fun joined(vararg parts: String) = parts.filter(String::isNotEmpty).joinToString(" · ")

/** The title, line and progress to the right of a big number on wide layouts. */
private fun Canvas.details(s: Scene, x: Float, right: Float, top: Float, bottom: Float, ink: Int, secondary: Int, track: Int, barColour: Int, sub: String = joined(s.poster.unit, s.poster.line)) {
  val p = s.poster
  val width = right - x
  val titlePen = s.title(s.fonts.titles, 20f, ink)
  val title = titlePen.fit(p.title, width)
  val subPen = pen(s.fonts.regular, 12f, secondary)
  val subText = subPen.fit(sub, width)
  val notePen = pen(s.fonts.regular, 11f, secondary)
  val note = p.progressNote?.let { notePen.fit(it, width) }
  val hasBar = p.progress != null
  val height = titlePen.box(1.1f) + 4f + subPen.box() + (if (hasBar) 15f else 0f) + (if (note != null) 4f + notePen.box() else 0f)
  var y = top + (bottom - top - height) / 2f
  label(title, x, y, titlePen, 1.1f)
  y += titlePen.box(1.1f) + 4f
  label(subText, x, y, subPen)
  y += subPen.box()
  if (hasBar) {
    bar(x, y + 10f, width, 5f, p.progress ?: 0f, track, barColour)
    y += 15f
  }
  if (note != null) label(note, x, y + 4f, notePen)
}

// Calendar

private fun Canvas.tearoffPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  val isWide = wide(w, h)
  drawRect(0f, 0f, w, h, fill(Hue.CREAM))
  drawRect(0f, 0f, w, 40f, fill(s.colour))
  val inset = if (isWide) 60f else 30f
  drawCircle(inset + 4.5f, 12.5f, 4.5f, fill(Hue.HOLE))
  drawCircle(w - inset - 4.5f, 12.5f, 4.5f, fill(Hue.HOLE))
  val monthPen = pen(s.fonts.bold, 11f, s.onColour, 0.18f)
  label(monthPen.fit(p.month, w - 2 * inset - 24f), w / 2f, 6f + (34f - monthPen.box()) / 2f, monthPen, align = CENTER)

  if (isWide) {
    val num = s.number(s.fonts.numbers, 96f, Hue.INK, -0.02f)
    val number = num.fit(p.number, w * 0.42f)
    label(number, 22f, 40f + (h - 40f - num.box(0.88f)) / 2f, num, 0.88f)
    val x = 22f + num.measureText(number) + 20f
    details(s, x, w - 22f, 40f, h, Hue.INK, Hue.GREY, Hue.TRACK, s.colour)
  } else {
    val titlePen = s.title(s.fonts.semibold, 13f, Hue.INK)
    val title = titlePen.fit(p.title, w - 28f)
    val footerTop = h - (1.5f + 8f + titlePen.box() + 11f)
    drawLine(14f, footerTop, w - 14f, footerTop, dashes(Hue.DASH, 1.5f))
    label(title, w / 2f, footerTop + 9.5f, titlePen, align = CENTER)

    val num = s.number(s.fonts.numbers, 78f, Hue.INK, -0.02f)
    val unitPen = pen(s.fonts.regular, 12f, Hue.GREY)
    val lines = listOfNotNull(
      Line(num.fit(p.number, w - 28f), num, 0.88f),
      p.unit.takeIf(String::isNotEmpty)?.let { Line(unitPen.fit(it, w - 28f), unitPen) },
    )
    stack(lines, w / 2f, 40f + (footerTop - 40f - stackHeight(lines, 2f)) / 2f, 2f, CENTER)
  }
  if (s.hasSticker) stickerAt(s, w - 22f, 40f, 30f, Hue.CREAM, s.colour)
}

private fun Canvas.flipPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  val isWide = wide(w, h)
  drawRect(0f, 0f, w, h, fill(Hue.FLIP))
  val kicker = pen(s.fonts.mono, 10f, Hue.MUTED, 0.14f)
  label(kicker.fit(p.kicker, w - 32f - if (s.hasSticker) 30f else 0f), 16f, 16f, kicker)
  val top = 16f + kicker.box() + 10f

  val titlePen = s.title(s.fonts.semibold, 14f, Hue.LIGHT_TEXT)
  val datePen = pen(s.fonts.regular, 11f, Hue.MUTED)

  // One tile per digit, or one wide tile for a word.
  val faces = if (p.isWord) listOf(p.number) else p.number.filter(Char::isDigit).padStart(2, '0').map(Char::toString)
  val area = if (isWide) w * 0.5f else w - 32f
  val gap = 6f
  val tileW = if (p.isWord) area else minOf(66f, (area - gap * (faces.size - 1)) / faces.size)
  val tileH = if (p.isWord) 74f else minOf(74f, tileW * 1.12f)
  val textBlock = titlePen.box() + 1f + datePen.box()

  val tilesTop: Float
  val tilesLeft = 16f
  if (isWide) {
    tilesTop = top + (h - 16f - top - tileH) / 2f
  } else {
    val bottom = h - 16f - textBlock
    tilesTop = top + maxOf(0f, (bottom - top - tileH) / 2f - 4f)
  }
  val digitPen = s.number(s.fonts.numbers, 66f * (tileW / 66f).coerceAtMost(1f) / (if (p.isWord) 0.6f else 1f), Hue.LIGHT_TEXT)
  if (p.isWord) digitPen.textSize = minOf(digitPen.textSize, 44f)
  var x = tilesLeft
  for (face in faces) {
    drawRoundRect(x, tilesTop, x + tileW, tilesTop + tileH, 10f, 10f, fill(Hue.FLIP_TILE))
    val text = digitPen.fit(face, tileW - 8f)
    label(text, x + tileW / 2f, tilesTop + (tileH - digitPen.box(1f)) / 2f, digitPen, 1f, CENTER)
    val split = tilesTop + tileH * 36f / 74f
    drawRect(x, split, x + tileW, split + 2f, fill(Hue.FLIP))
    x += tileW + gap
  }

  if (isWide) {
    val left = x + 14f
    val right = w - 16f
    val title = titlePen.fit(p.title, right - left)
    val date = datePen.fit(p.line, right - left)
    val y = tilesTop + (tileH - textBlock) / 2f
    label(title, left, y, titlePen)
    label(date, left, y + titlePen.box() + 1f, datePen)
  } else {
    val y = h - 16f - textBlock
    label(titlePen.fit(p.title, w - 32f), 16f, y, titlePen)
    label(datePen.fit(p.line, w - 32f), 16f, y + titlePen.box() + 1f, datePen)
  }
  if (s.hasSticker) stickerAt(s, w - 24f, 22f, 26f, Hue.FLIP_TILE, Hue.LIGHT_TEXT)
}

// Minimal

private fun Canvas.paperPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  drawRect(0f, 0f, w, h, fill(0xFFF3EEE6.toInt()))
  val kicker = pen(s.fonts.bold, 10f, Hue.GREY, 0.16f)
  label(kicker.fit(p.kicker, w - 36f - if (s.hasSticker) 34f else 0f), 18f, 16f, kicker)
  val num = s.number(s.fonts.serif, 82f, Hue.INK, -0.02f)
  val titlePen = s.title(s.fonts.semibold, 13f, Hue.INK)
  val datePen = pen(s.fonts.regular, 11f, Hue.GREY)
  val numberTop = 16f + kicker.box() + 6f

  if (wide(w, h)) {
    num.textSize *= 1.15f
    val number = num.fit(p.number, w * 0.45f)
    val nh = num.box(0.9f)
    val top = numberTop + (h - 16f - numberTop - nh) / 2f
    label(number, 18f, top, num, 0.9f)
    val x = 18f + num.measureText(number) + 24f
    val width = w - 18f - x
    drawRect(x, top + 8f, x + 26f, top + 10f, fill(s.colour))
    val titleBig = s.title(s.fonts.semibold, 16f, Hue.INK)
    label(titleBig.fit(p.title, width), x, top + 18f, titleBig)
    label(datePen.fit(joined(p.unit, p.line), width), x, top + 18f + titleBig.box(), datePen)
    p.progressNote?.let { note -> label(datePen.fit(note, width), x, top + 18f + titleBig.box() + datePen.box() + 2f, datePen) }
  } else {
    val number = num.fit(p.number, w - 36f)
    label(number, 18f, numberTop, num, 0.9f)
    val numberBottom = numberTop + num.box(0.9f)
    val bottomBlock = 8f + 2f + 8f + titlePen.box() + datePen.box()
    val y = maxOf(numberBottom, h - 16f - bottomBlock)
    drawRect(18f, y + 8f, 44f, y + 10f, fill(s.colour))
    label(titlePen.fit(p.title, w - 36f), 18f, y + 18f, titlePen)
    label(datePen.fit(p.line, w - 36f), 18f, y + 18f + titlePen.box(), datePen)
  }
  if (s.hasSticker) stickerAt(s, w - 30f, 28f, 30f, s.colour, s.onColour)
}

private fun Canvas.ringPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  drawRect(0f, 0f, w, h, fill(Hue.CREAM))
  if (wide(w, h)) {
    val d = minOf(h - 28f, 150f)
    val cx = 18f + d / 2f
    val cy = h / 2f
    ringFace(s, cx, cy, d)
    details(s, 18f + d + 22f, w - 20f, 0f, h, Hue.INK, Hue.GREY, Hue.TRACK, s.colour, joined(p.line))
  } else {
    val bottomPen = s.title(s.fonts.semibold, 12f, Hue.INK)
    val bottom = bottomPen.fit(joined(p.title, p.shortDate), w - 24f)
    val bottomTop = h - 14f - bottomPen.box()
    label(bottom, w / 2f, bottomTop, bottomPen, align = CENTER)
    val room = bottomTop - 12f - 8f
    val d = if (room > 130f && w > 200f) minOf(room, w - 24f, 170f) else 118f
    ringFace(s, w / 2f, 12f + d / 2f + maxOf(0f, (room - d) / 2f), d)
  }
  if (s.hasSticker) stickerAt(s, w - 24f, 24f, 28f, s.colour, s.onColour)
}

/** The ring with the number and unit inside, [d] across. */
private fun Canvas.ringFace(s: Scene, cx: Float, cy: Float, d: Float) {
  val p = s.poster
  val k = d / 118f
  ring(cx, cy, 51f * k, 10f * k, p.progress, Hue.TRACK, s.colour)
  val num = s.number(s.fonts.numbers, 46f * k, Hue.INK)
  val unitPen = pen(s.fonts.regular, 11f * k, Hue.GREY)
  val inner = 76f * k
  val lines = listOfNotNull(
    Line(num.fit(p.number, inner), num, 0.9f),
    p.unit.takeIf(String::isNotEmpty)?.let { Line(unitPen.fit(it, inner), unitPen) },
  )
  stack(lines, cx, cy - stackHeight(lines, 0f) / 2f, 0f, CENTER)
}

// Bold

private fun Canvas.stampPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  drawRect(0f, 0f, w, h, fill(s.colour))
  val room = w - 32f - if (s.hasSticker) 34f else 0f
  val titlePen = s.title(s.fonts.bold, 15f, s.onColour)
  val subPen = pen(s.fonts.medium, 11f, s.onColour)
  stack(listOf(Line(titlePen.fit(p.title, room), titlePen), Line(subPen.fit(joined(p.unit, p.shortDate), room), subPen)), 16f, 16f, 2f)
  val num = s.number(s.fonts.numbers, 150f, s.onColour, -0.04f)
  val number = num.fit(p.number, w - 8f)
  // Bleeds off the bottom right, as printed.
  val boxH = num.box(0.8f)
  label(number, w + 8f, h + 22f * (num.textSize / 150f) - boxH, num, 0.8f, RIGHT)
  if (s.hasSticker) stickerAt(s, w - 28f, 28f, 30f, s.onColour, s.colour)
}

private fun Canvas.stripesPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  val light = Tone.mix(s.colour, Hue.WHITE, 0.7f)
  drawRect(0f, 0f, w, h, stripes(s.colour, light, 14f))
  val card = RectF(20f, 24f, w - 20f, h - 24f)
  drawRoundRect(card, 18f, 18f, fill(Hue.FLIP))
  val numberColour = if (Tone.contrast(s.colour, Hue.FLIP) >= 3.0) s.colour else light
  val num = s.number(s.fonts.numbers, 60f, numberColour)
  val unitPen = pen(s.fonts.regular, 11f, 0xFFB3A89C.toInt())
  val titlePen = s.title(s.fonts.semibold, 12f, Hue.LIGHT_TEXT)
  val width = card.width() - 24f
  val lines = listOfNotNull(
    Line(num.fit(p.number, width), num, 0.9f),
    p.unit.takeIf(String::isNotEmpty)?.let { Line(unitPen.fit(it, width), unitPen) },
    Line(titlePen.fit(p.title, width), titlePen, before = 4f),
  )
  stack(lines, card.centerX(), card.centerY() - stackHeight(lines, 2f) / 2f, 2f, CENTER)
  if (s.hasSticker) stickerAt(s, card.right - 2f, card.top + 2f, 28f, s.colour, s.onColour)
}

// Photo

private fun Canvas.photoPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  picture(s.photo, RectF(0f, 0f, w, h)) { sw, sh -> sunsetScene(sw, sh) }
  drawRect(0f, h - 96f, w, h, fade(h - 96f, h, 0x0014100C, 0xB814100C.toInt()))
  if (p.shortDate.isNotEmpty()) {
    val chip = pen(s.fonts.bold, 10f, Hue.INK, 0.06f)
    val text = chip.fit(p.shortDate.uppercase(), w - 60f)
    val cw = chip.measureText(text) + 18f
    val ch = chip.box() + 8f
    drawRoundRect(12f, 12f, 12f + cw, 12f + ch, ch / 2f, ch / 2f, fill(0xE0FFFDFA.toInt()))
    label(text, 12f + 9f, 16f, chip)
  }
  val num = s.number(s.fonts.numbers, 54f, Hue.WHITE)
  val unitPen = pen(s.fonts.semibold, 12f, Hue.WHITE)
  val lines = listOfNotNull(
    Line(num.fit(p.number, w - 28f), num, 0.88f),
    p.unit.takeIf(String::isNotEmpty)?.let { Line(unitPen.fit(it, w - 28f), unitPen) },
  )
  stack(lines, 14f, h - 12f - stackHeight(lines, 2f), 2f)
  if (s.hasSticker) stickerAt(s, w - 26f, 26f, 28f, s.colour, s.onColour)
}

private fun Canvas.polaroidPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  drawRect(0f, 0f, w, h, fill(Hue.TRACK))
  val isWide = wide(w, h)
  val frameW = 136f
  val frameH = 150f
  val left = if (isWide) 24f else (w - frameW) / 2f
  val top = (h - frameH) / 2f - 1f
  save()
  rotate(-5f, left + frameW / 2f, top + frameH / 2f)
  drawRoundRect(left, top, left + frameW, top + frameH, 3f, 3f, shadowed(Hue.WHITE, 8f, 5f, 0x4D000000))
  picture(s.photo, RectF(left + 8f, top + 8f, left + 128f, top + 104f)) { sw, sh -> mountainScene(sw, sh) }
  if (!isWide) {
    val caption = pen(s.fonts.hand, 19f, Hue.INK)
    if (s.style.font != StudioFont.AUTO) caption.typeface = s.title(s.fonts.hand, 19f, Hue.INK).typeface
    val text = caption.fit(p.caption, frameW - 14f, 0.62f)
    label(text, left + frameW / 2f, top + 104f, caption, 44f / caption.textSize, CENTER)
  }
  if (s.hasSticker) stickerAt(s, left + frameW - 8f, top + 10f, 28f, s.colour, s.onColour)
  restore()

  if (isWide) {
    val x = left + frameW + 28f
    val width = w - 20f - x
    val caption = s.title(s.fonts.hand, 30f, Hue.INK)
    if (s.style.font == StudioFont.AUTO) caption.typeface = s.fonts.hand
    val layout = block(p.caption, caption, width, 3, 20f)
    val datePen = pen(s.fonts.regular, 12f, Hue.GREY)
    val height = layout.height + 6f + datePen.box()
    val y = (h - height) / 2f
    drawBlock(layout, x, y)
    label(datePen.fit(p.line, width), x, y + layout.height + 6f, datePen)
  }
}

// Celebrate

private fun Canvas.giftTagPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  val bg = Tone.mix(s.colour, Hue.CREAM, 0.86f)
  val dark = Tone.readable(Tone.mix(s.colour, Hue.INK, 0.35f), bg, 4.5)
  drawRect(0f, 0f, w, h, fill(bg))
  val isWide = wide(w, h)
  val tagLeft = if (isWide) 30f else w / 2f - 54f
  val tagTop = if (isWide) (h - 104f) / 2f + 6f else 26f + maxOf(0f, (h - 176f) / 2f)
  // The string, from the corner to the tag's hole.
  svg("M14 10 C40 6 70 10 88 34", line(dark, 2f), tagLeft - 34f, tagTop - 26f)
  val tag = Path().apply {
    moveTo(tagLeft + 25.92f, tagTop)
    lineTo(tagLeft + 82.08f, tagTop)
    lineTo(tagLeft + 108f, tagTop + 22.88f)
    lineTo(tagLeft + 108f, tagTop + 104f)
    lineTo(tagLeft, tagTop + 104f)
    lineTo(tagLeft, tagTop + 22.88f)
    close()
  }
  drawPath(tag, fill(s.colour))
  drawCircle(tagLeft + 54f, tagTop + 14f, 5f, fill(bg))
  val num = s.number(s.fonts.numbers, 54f, s.onColour)
  val unitPen = pen(s.fonts.medium, 11f, s.onColour)
  val lines = listOfNotNull(
    Line(num.fit(p.number, 96f), num, 0.9f),
    p.unit.takeIf(String::isNotEmpty)?.let { Line(unitPen.fit(it, 96f), unitPen) },
  )
  stack(lines, tagLeft + 54f, tagTop + 104f - 12f - stackHeight(lines, 0f), 0f, CENTER)

  if (isWide) {
    details(s, tagLeft + 108f + 24f, w - 20f, 0f, h, dark, Tone.withAlpha(dark, 0.8f), Tone.mix(s.colour, Hue.CREAM, 0.7f), s.colour, p.line)
  } else {
    val titlePen = s.title(s.fonts.bold, 13f, dark)
    label(titlePen.fit(p.title, w - 20f), w / 2f, h - 16f - titlePen.box(), titlePen, align = CENTER)
  }
  if (s.hasSticker) stickerAt(s, w - 26f, 28f, 28f, s.colour, s.onColour)
}

private fun Canvas.buntingPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  drawRect(0f, 0f, w, h, fill(Hue.CREAM))
  bunting(w, 12f, 16f, 22f, 0xFF5A544C.toInt())
  val num = s.number(s.fonts.numbers, 70f, Hue.INK)
  val unitPen = pen(s.fonts.regular, 11f, Hue.GREY)
  val titlePen = s.title(s.fonts.bold, 13f, Hue.INK)
  val width = w - 20f - if (s.hasSticker) 60f else 0f
  val lines = listOfNotNull(
    Line(num.fit(p.number, width), num, 0.88f),
    p.unit.takeIf(String::isNotEmpty)?.let { Line(unitPen.fit(it, width), unitPen) },
    Line(titlePen.fit(p.title, width), titlePen, before = 3f),
  )
  val top = 52f
  val bottom = h - 12f
  stack(lines, w / 2f, top + (bottom - top - stackHeight(lines, 2f)) / 2f, 2f, CENTER)
  if (s.hasSticker) stickerAt(s, w - 26f, h - 28f, 30f, s.colour, s.onColour)
}

// Travel

private fun Canvas.boardingPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  drawRect(0f, 0f, w, h, fill(s.colour))
  val t = RectF(12f, 12f, w - 12f, h - 12f)
  drawRoundRect(t, 14f, 14f, fill(Hue.CREAM))
  val accent = Tone.readable(s.colour, Hue.CREAM, 3.0)
  val passPen = pen(s.fonts.mono, 9f, accent, 0.12f)
  label(passPen.fit("BOARDING PASS", t.width() - 24f - if (s.hasSticker) 30f else 0f), t.left + 12f, t.top + 11f, passPen)
  val codes = pen(s.fonts.mono, 20f, Hue.INK)
  val codeTop = t.top + 11f + passPen.box() + 6f
  val codeH = codes.box()
  label(p.from, t.left + 12f, codeTop, codes)
  label(p.to, t.right - 12f, codeTop, codes, align = RIGHT)
  val arrowX = t.centerX() - 14f
  svg("M1 7 H27 M20 2 L27 7 L20 12", line(Hue.GREY, 1.6f), arrowX, codeTop + codeH / 2f - 7f)

  val divider = codeTop + codeH + 10f
  drawLine(t.left + 10f, divider, t.right - 10f, divider, dashes(Hue.DASH, 1.5f))
  drawCircle(t.left, divider, 7f, fill(s.colour))
  drawCircle(t.right, divider, 7f, fill(s.colour))

  val kicker = pen(s.fonts.mono, 9f, Hue.GREY, 0.1f)
  val num = s.number(s.fonts.numbers, 40f, Hue.INK)
  val unitPen = pen(s.fonts.semibold, 12f, Hue.INK)
  val datePen = pen(s.fonts.mono, 11f, Hue.INK)
  val date = p.shortDate.uppercase()
  val inner = t.width() - 24f
  val blockH = kicker.box() + 2f + num.box(0.9f)
  val space = t.bottom - 10f - (divider + 9f)
  val top = divider + 9f + maxOf(0f, (space - blockH) / 2f)
  val rowTop = top + kicker.box() + 2f
  val base = num.baseline(rowTop, 0.9f)
  // The date sits at the end of the number's row when all three fit, else up beside the kicker.
  val dateW = datePen.measureText(date)
  val together = num.measureText(p.number) + 4f + unitPen.measureText(p.unit) + 12f + dateW <= inner
  if (together) {
    label(kicker.fit(p.kicker, inner), t.left + 12f, top, kicker)
    datePen.textAlign = RIGHT
    drawText(date, t.right - 12f, base - 3f, datePen)
  } else {
    val smallDate = pen(s.fonts.mono, 9f, Hue.INK, 0.06f)
    val dateText = smallDate.fit(date, inner * 0.55f)
    label(kicker.fit(p.kicker, inner - smallDate.measureText(dateText) - 8f), t.left + 12f, top, kicker)
    label(dateText, t.right - 12f, top, smallDate, align = RIGHT)
  }
  val numberRoom = if (together) inner - dateW - 12f else inner
  val number = num.fit(p.number, numberRoom - minOf(unitPen.measureText(p.unit), numberRoom * 0.35f) - 4f)
  num.textAlign = Paint.Align.LEFT
  drawText(number, t.left + 12f, base, num)
  val ux = t.left + 16f + num.measureText(number)
  unitPen.textAlign = Paint.Align.LEFT
  drawText(unitPen.fit(p.unit, t.left + 12f + numberRoom - ux), ux, base, unitPen)
  if (s.hasSticker) stickerAt(s, t.right - 18f, t.top + 16f, 24f, s.colour, s.onColour)
}

private fun Canvas.postcardPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  val bg = 0xFFF3EAD8.toInt()
  drawRect(0f, 0f, w, h, fill(bg))
  // The stamp, with its perforated edge.
  val sx = w - 14f - 40f
  val sy = 14f
  drawRect(sx, sy, sx + 40f, sy + 48f, fill(Hue.CREAM))
  val hole = fill(bg)
  var i = 0f
  while (i <= 40f) {
    drawCircle(sx + i, sy, 1.6f, hole)
    drawCircle(sx + i, sy + 48f, 1.6f, hole)
    i += 4f
  }
  i = 0f
  while (i <= 48f) {
    drawCircle(sx, sy + i, 1.6f, hole)
    drawCircle(sx + 40f, sy + i, 1.6f, hole)
    i += 4f
  }
  drawRect(sx + 5f, sy + 5f, sx + 35f, sy + 43f, fill(0xFFF6E3DB.toInt()))
  drawCircle(sx + 20f, sy + 20f, 7f, fill(s.colour))
  svg("M0 28 Q7.5 24 15 28 T30 28 V38 H0 Z", fill(0xFF2C6FB8.toInt()), sx + 5f, sy + 5f)
  val greet = pen(s.fonts.serifItalic, 15f, Hue.BROWN)
  label("Greetings from", 16f, 16f, greet)

  val numberColour = Tone.readable(s.colour, bg, 3.0)
  val num = s.number(s.fonts.serif, 66f, numberColour)
  val unitPen = pen(s.fonts.semibold, 12f, Hue.BROWN)
  val room = w - 32f - if (s.hasSticker) 40f else 0f
  val number = num.fit(p.number, room * 0.7f)
  val numberTop = h - 14f - num.box(0.86f)

  // The title: one line if it fits, else two, shrunk until it clears the number.
  val titleTop = 16f + greet.box()
  val titleWidth = sx - 10f - 16f
  val titlePen = s.title(s.fonts.serif, 38f, Hue.INK)
  val floor = titlePen.textSize * 0.5f
  val oneLine = titlePen.measureText(p.title)
  val lines = if (oneLine * 0.72f <= titleWidth) 1 else 2
  if (lines == 1 && oneLine > titleWidth) titlePen.textSize *= titleWidth / oneLine * 0.98f
  var layout = block(p.title, titlePen, titleWidth, lines, titlePen.textSize * 0.66f, spacing = 0.92f)
  while (layout.height > numberTop - 2f - titleTop && titlePen.textSize > floor) {
    titlePen.textSize -= 1f
    layout = block(p.title, titlePen, titleWidth, lines, titlePen.textSize, spacing = 0.92f)
  }
  // The postmark, where the title leaves room for it.
  val mx = w - 30f - 70f
  val titleRight = 16f + (0 until layout.lineCount).maxOf { layout.getLineWidth(it) }
  val markTop = 62f
  val titleBottom = titleTop + layout.height
  if (titleRight < mx - 4f || titleBottom < markTop - 4f) {
    val mark = Tone.withAlpha(Hue.BROWN, 0.45f)
    drawCircle(mx + 50f, markTop + 20f, 15f, line(mark, 1.5f))
    svg("M0 14 Q8 10 16 14 T32 14 T48 14 M0 22 Q8 18 16 22 T32 22 T48 22 M0 30 Q8 26 16 30 T32 30 T48 30", line(mark, 1.3f), mx, markTop)
  }
  drawBlock(layout, 16f, titleTop)

  val base = num.baseline(numberTop, 0.86f)
  num.textAlign = Paint.Align.LEFT
  drawText(number, 16f, base, num)
  val ux = 16f + num.measureText(number) + 6f
  unitPen.textAlign = Paint.Align.LEFT
  drawText(unitPen.fit(p.unit, 16f + room - ux), ux, base, unitPen)
  if (s.hasSticker) stickerAt(s, w - 28f, h - 30f, 30f, s.colour, s.onColour)
}

// Love & night

private fun Canvas.heartsPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  val bg = Tone.mix(s.colour, Hue.CREAM, 0.86f)
  val dark = Tone.readable(Tone.mix(s.colour, Hue.INK, 0.35f), bg, 4.5)
  drawRect(0f, 0f, w, h, fill(bg))
  val oy = maxOf(0f, (h - 176f) / 2f)
  heart(w / 2f - 75f, 8f + 1.2f + oy, 150f, Tone.mix(s.colour, Hue.CREAM, 0.7f))
  val num = s.number(s.fonts.numbers, 62f, dark)
  val unitPen = pen(s.fonts.semibold, 11f, dark)
  val lines = listOfNotNull(
    Line(num.fit(p.number, 104f), num, 0.88f),
    p.unit.takeIf(String::isNotEmpty)?.let { Line(unitPen.fit(it, 104f), unitPen) },
  )
  stack(lines, w / 2f, 34f + oy + (62f * 0.88f - num.box(0.88f)) / 2f, 2f, CENTER)
  val titlePen = s.title(s.fonts.bold, 13f, dark)
  label(titlePen.fit(p.title, w - 20f), w / 2f, h - 12f - titlePen.box(), titlePen, align = CENTER)
  if (s.hasSticker) stickerAt(s, w - 26f, 26f, 28f, Hue.CREAM, s.colour)
}

private fun Canvas.nightPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  drawRect(0f, 0f, w, h, fill(Hue.NIGHT))
  stars(w, h, Hue.MOON)
  moon(w - 36f, 36f, 15f, Hue.MOON, Hue.NIGHT)
  val num = s.number(s.fonts.numbers, 74f, Hue.MOON)
  val unitPen = pen(s.fonts.regular, 12f, 0xFFB5D0E1.toInt())
  val titlePen = s.title(s.fonts.semibold, 13f, Hue.LIGHT_TEXT)
  val width = w - 32f
  val lines = listOfNotNull(
    Line(num.fit(p.number, width), num, 0.86f),
    p.unit.takeIf(String::isNotEmpty)?.let { Line(unitPen.fit(it, width), unitPen) },
    Line(titlePen.fit(p.title, width), titlePen, before = 2f),
  )
  stack(lines, 16f, h - 14f - stackHeight(lines, 2f), 2f)
  if (s.hasSticker) stickerAt(s, 26f, 26f, 28f, s.colour, s.onColour)
}

// Sunny & streaks

private fun Canvas.sunnyPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  sunburst(w, h, 0xFFF2C230.toInt(), 0xFFF7D35C.toInt())
  val card = RectF(30f, 24f, w - 30f, h - 24f)
  drawRoundRect(card, 18f, 18f, shadowed(Hue.CREAM, 8f, 5f, 0x666E6020))
  drawPath(rounded(RectF(card.left, card.top, card.right, card.top + 24f), 18f, topOnly = true), fill(s.colour))
  drawCircle(card.left + 30f, card.top + 12f, 4f, fill(Hue.CREAM))
  drawCircle(card.right - 30f, card.top + 12f, 4f, fill(Hue.CREAM))
  val num = s.number(s.fonts.numbers, 52f, Hue.INK)
  val unitPen = pen(s.fonts.regular, 10f, Hue.GREY)
  val titlePen = s.title(s.fonts.bold, 12f, Hue.INK)
  val width = card.width() - 16f
  val lines = listOfNotNull(
    Line(num.fit(p.number, width), num, 0.88f),
    p.unit.takeIf(String::isNotEmpty)?.let { Line(unitPen.fit(it, width), unitPen) },
    Line(titlePen.fit(p.title, width), titlePen, before = 3f),
  )
  val top = card.top + 24f
  stack(lines, card.centerX(), top + (card.bottom - top - stackHeight(lines, 1f)) / 2f, 1f, CENTER)
  if (s.hasSticker) stickerAt(s, card.right - 2f, card.top + 2f, 28f, Hue.CREAM, s.colour)
}

private fun Canvas.streakPoster(s: Scene, w: Float, h: Float) {
  val p = s.poster
  drawRect(0f, 0f, w, h, fill(s.colour))
  val room = w - 32f - if (s.hasSticker) 34f else 0f
  val datePen = pen(s.fonts.bold, 10f, s.onColour, 0.14f)
  val num = s.number(s.fonts.numbers, 72f, s.onColour)
  val subPen = s.title(s.fonts.medium, 12f, s.onColour)
  stack(
    listOf(
      Line(datePen.fit(p.line.uppercase(), room), datePen),
      Line(num.fit(p.number, w - 32f), num, 0.86f, before = 8f),
      Line(subPen.fit(joined(p.unit, p.title), w - 32f), subPen, before = 2f),
    ),
    16f, 16f, 0f,
  )
  val size = 16f
  val gap = 5f
  val y = h - 16f - size
  p.week.forEachIndexed { i, done ->
    val x = 16f + i * (size + gap)
    drawRoundRect(x, y, x + size, y + size, 5f, 5f, fill(if (done) s.onColour else Tone.withAlpha(s.onColour, 0.25f)))
  }
  if (s.hasSticker) stickerAt(s, w - 28f, 28f, 30f, s.onColour, s.colour)
}
