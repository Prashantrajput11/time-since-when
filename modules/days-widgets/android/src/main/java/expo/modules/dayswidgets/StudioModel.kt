package expo.modules.dayswidgets

import java.util.Locale

/*
 * The widget studio: the designs a widget can wear, their options, and the words each
 * design puts on it. No Android APIs here, so it runs in plain JVM unit tests; the
 * drawing is in PosterArt.kt. The approved design is the "Widget studio" canvas
 * (16 templates in 8 groups, 7 free and 9 Pro).
 */

internal enum class TemplateGroup(val label: String) {
  CALENDAR("Calendar"),
  MINIMAL("Minimal"),
  BOLD("Bold"),
  PHOTO("Photo"),
  CELEBRATE("Celebrate"),
  TRAVEL("Travel"),
  LOVE_NIGHT("Love & night"),
  SUNNY_STREAKS("Sunny & streaks"),
}

/** The studio's ten colours, as ARGB. */
internal enum class StudioColour(val id: String, val label: String, val argb: Int) {
  CORAL("coral", "Coral", 0xFFC2452D.toInt()),
  LAVENDER("lavender", "Lavender", 0xFF6A4BC4.toInt()),
  SAGE("sage", "Sage", 0xFF3D7A4E.toInt()),
  SAND("sand", "Sand", 0xFF8F6514.toInt()),
  SKY("sky", "Sky", 0xFF2C6FB8.toInt()),
  ROSE("rose", "Rose", 0xFFBD3D6B.toInt()),
  BUTTER("butter", "Butter", 0xFFF2C230.toInt()),
  MINT("mint", "Mint", 0xFF1D7D5C.toInt()),
  PEACH("peach", "Peach", 0xFFB55A22.toInt()),
  STONE("stone", "Stone", 0xFF5C5751.toInt());

  companion object {
    fun of(id: String?) = entries.firstOrNull { it.id == id }
  }
}

internal enum class Template(
  val id: String,
  val label: String,
  val group: TemplateGroup,
  val pro: Boolean,
  /** The colour it starts with when picked. */
  val colour: StudioColour,
  /**
   * The chosen colour paints the design itself. The others keep their own colours
   * (a night sky stays navy) and the colour goes to the sticker instead.
   */
  val paintsColour: Boolean = true,
  /** Shows a photo: the widget's own, else the countdown's cover, else a drawn scene. */
  val usesPhoto: Boolean = false,
) {
  TEAROFF("tearoff", "Tear-off page", TemplateGroup.CALENDAR, false, StudioColour.CORAL),
  FLIP("flip", "Flip clock", TemplateGroup.CALENDAR, true, StudioColour.CORAL, paintsColour = false),
  PAPER("paper", "Paper", TemplateGroup.MINIMAL, false, StudioColour.LAVENDER),
  RING("ring", "Ring", TemplateGroup.MINIMAL, false, StudioColour.SKY),
  STAMP("stamp", "Stamp", TemplateGroup.BOLD, false, StudioColour.CORAL),
  STRIPES("stripes", "Stripes", TemplateGroup.BOLD, true, StudioColour.BUTTER),
  PHOTO("photo", "Full photo", TemplateGroup.PHOTO, true, StudioColour.SKY, paintsColour = false, usesPhoto = true),
  POLAROID("polaroid", "Polaroid", TemplateGroup.PHOTO, true, StudioColour.SKY, paintsColour = false, usesPhoto = true),
  GIFTTAG("gifttag", "Gift tag", TemplateGroup.CELEBRATE, false, StudioColour.ROSE),
  BUNTING("bunting", "Bunting", TemplateGroup.CELEBRATE, true, StudioColour.ROSE, paintsColour = false),
  BOARDING("boarding", "Boarding pass", TemplateGroup.TRAVEL, true, StudioColour.SKY),
  POSTCARD("postcard", "Postcard", TemplateGroup.TRAVEL, true, StudioColour.CORAL),
  HEARTS("hearts", "Hearts", TemplateGroup.LOVE_NIGHT, true, StudioColour.ROSE),
  NIGHT("night", "Night sky", TemplateGroup.LOVE_NIGHT, true, StudioColour.SKY, paintsColour = false),
  SUNNY("sunny", "Sunny", TemplateGroup.SUNNY_STREAKS, false, StudioColour.CORAL),
  STREAK("streak", "Streak", TemplateGroup.SUNNY_STREAKS, false, StudioColour.MINT);

  companion object {
    fun of(id: String?) = entries.firstOrNull { it.id == id }
  }
}

/** A little picture stuck on the widget; on the journey widget, the traveller. 24-unit outline paths. */
internal enum class Sticker(val id: String, val label: String, val path: String?) {
  NONE("none", "None", null),
  PLANE("plane", "Plane", "M3 13 L21 6 L14 21 L11 14 Z M11 14 L21 6"),
  CAKE("cake", "Cake", "M4 20 H20 V12 H4 Z M4 15 C7 17 9 13 12 15 C15 17 17 13 20 15 M12 12 V8 M12 5 V4"),
  HEART("heart", "Heart", "M12 20 C12 20 3 14.5 3 8.8 C3 6.1 5.1 4 7.7 4 C9.5 4 11.1 5 12 6.5 C12.9 5 14.5 4 16.3 4 C18.9 4 21 6.1 21 8.8 C21 14.5 12 20 12 20 Z"),
  STAR("star", "Star", "M12 3 L14.7 8.9 L21 9.6 L16.3 13.9 L17.6 20.2 L12 17 L6.4 20.2 L7.7 13.9 L3 9.6 L9.3 8.9 Z"),
  GIFT("gift", "Gift", "M4 10 H20 V20 H4 Z M3 7 H21 V10 H3 Z M12 7 V20 M12 7 C10 3 6 4 8 7 M12 7 C14 3 18 4 16 7");

  /** Stickers are Pro (the journey's plane, which stands for none there, stays free). */
  val pro: Boolean get() = this != NONE

  companion object {
    fun of(id: String?) = entries.firstOrNull { it.id == id }
  }
}

/** The font of the big number and the title. Anything but Auto is Pro. */
internal enum class StudioFont(val id: String, val label: String) {
  AUTO("auto", "Auto"),
  CONDENSED("condensed", "Condensed"),
  SERIF("serif", "Serif"),
  HANDWRITTEN("handwritten", "Handwritten"),
  MONO("mono", "Mono");

  val pro: Boolean get() = this != AUTO

  companion object {
    fun of(id: String?) = entries.firstOrNull { it.id == id }
  }
}

/** How a poster or journey widget looks. */
internal data class WidgetStyle(
  val template: Template = Template.TEAROFF,
  val colour: StudioColour = template.colour,
  val sticker: Sticker = Sticker.NONE,
  val font: StudioFont = StudioFont.AUTO,
  /** The widget's own photo: a file the studio copied into the app's storage. */
  val photo: String? = null,
) {
  /** Uses something only Pro unlocks. */
  val needsPro: Boolean get() = template.pro || font.pro || sticker.pro

  /**
   * What actually shows. Without Pro, a Pro design falls back to the tear-off page in
   * the same colour, a Pro font to Auto and a sticker to none; the choice stays saved for
   * when Pro is back.
   */
  fun shown(pro: Boolean): WidgetStyle =
    if (pro || !needsPro) this else copy(template = if (template.pro) Template.TEAROFF else template, font = StudioFont.AUTO, sticker = Sticker.NONE)
}

/** Everything a design writes on a widget, worked out for one item and one template. */
internal class Poster(
  /** '30', '2,492', or a word: 'Today', 'Not yet', '–'. */
  val number: String,
  val isWord: Boolean,
  /** Under or beside the number: 'days to go', 'sleeps to go', 'days since'. May be empty. */
  val unit: String,
  /** [unit] without the title some designs fold into it, for layouts that show the title beside it. */
  val shortUnit: String,
  /** A small line in capitals above the number, where a design has one: 'DAYS UNTIL'. */
  val kicker: String,
  val title: String,
  /** 'Mon, 1 Feb', 'Since 14 Feb 2020', 'Due in 3 days'. */
  val line: String,
  /** '1 Feb', or with the year when it isn't this year. */
  val shortDate: String,
  /** The tear-off page's heading: 'FEBRUARY'. */
  val month: String,
  /** The date's day of the month, for the Coming up list's page icons; empty without a date. */
  val day: String,
  /** How far along the wait is, 0 to 1; null when there's nothing to measure. */
  val progress: Float?,
  /** Says what [progress] measures: 'Added 12 Oct · 58% of the wait done'. */
  val progressNote: String?,
  /** Seven days ending today, oldest first: true where the day counts (logged, or within the run). */
  val week: BooleanArray,
  /** The boarding pass's route: 'NOW' → 'GOA'. */
  val from: String,
  val to: String,
  /** The polaroid's handwritten caption: '30 days to Goa!' */
  val caption: String,
  /** For screen readers. */
  val summary: String,
  val phase: Phase,
)

private fun plural(n: Long, one: String, many: String) = if (Math.abs(n) == 1L) one else many

/** A since day's next milestone in days. */
internal fun nextMilestone(days: Long): Long {
  val steps = longArrayOf(7, 30, 50, 100, 200, 365, 500, 730, 1000)
  steps.firstOrNull { it > days }?.let { return it }
  return (days / 1000 + 1) * 1000
}

/** Three capital letters for the boarding pass, from a title: 'Goa trip' → 'GOA'. */
internal fun routeCode(title: String): String {
  val letters = title.split(Regex("\\s+")).map { word -> word.filter(Char::isLetter) }.filter(String::isNotEmpty)
  val joined = letters.joinToString("")
  if (joined.isEmpty()) return "DAY"
  val first = letters.first()
  val code = if (first.length >= 3) first.take(3) else joined.take(3)
  return code.uppercase(Locale.getDefault())
}

/** What [template] writes for [view] today. */
internal fun poster(view: ItemView, template: Template, today: Long, words: Words): Poster {
  val item = view.item
  val n = view.days ?: 0
  val title = item.title
  val date = view.date

  val unit = when (view.phase) {
    Phase.UPCOMING -> when (template) {
      Template.NIGHT -> plural(n, "sleep to go", "sleeps to go")
      Template.BOARDING, Template.RING -> plural(n, "day", "days")
      Template.PHOTO -> plural(n, "day", "days") + " to $title"
      Template.PAPER -> plural(n, "day until", "days until")
      else -> plural(n, "day to go", "days to go")
    }
    Phase.TODAY -> if (template == Template.PHOTO) "It's $title day" else "It's the day"
    Phase.DONE -> plural(n, "day ago", "days ago")
    Phase.SINCE -> if (template == Template.RING) plural(n, "day", "days") else plural(n, "day since", "days since")
    Phase.ACTIVITY -> plural(n, "day since", "days since")
    Phase.ACTIVITY_TODAY -> "Done today"
    Phase.NOT_YET -> "Not logged yet"
    Phase.STALE -> "Open the app"
  }
  val shortUnit = when {
    template != Template.PHOTO -> unit
    view.phase == Phase.UPCOMING -> plural(n, "day to go", "days to go")
    view.phase == Phase.TODAY -> "It's the day"
    else -> unit
  }

  val kicker = when (view.phase) {
    Phase.UPCOMING -> when (template) {
      Template.BOARDING -> "DEPARTS IN"
      Template.FLIP -> plural(n, "DAY TO GO", "DAYS TO GO")
      else -> plural(n, "DAY UNTIL", "DAYS UNTIL")
    }
    Phase.TODAY -> if (template == Template.BOARDING) "BOARDING NOW" else "TODAY"
    Phase.DONE -> if (template == Template.BOARDING) "LANDED" else plural(n, "DAY AGO", "DAYS AGO")
    Phase.SINCE -> if (template == Template.BOARDING) "AWAY FOR" else plural(n, "DAY SINCE", "DAYS SINCE")
    Phase.ACTIVITY, Phase.ACTIVITY_TODAY -> "LAST DONE"
    Phase.NOT_YET -> "NOT YET"
    Phase.STALE -> "DAYS TRACKER"
  }

  val todayYear = CivilDay.parts(today)[0]
  fun withYear(day: Long): String {
    val year = CivilDay.parts(day)[0]
    return if (year == todayYear) words.dayMonth(day) else "${words.dayMonth(day)} $year"
  }
  val shortDate = when {
    item.kind == ItemKind.ACTIVITY && item.due != null -> "due ${words.dayMonth(item.due)}"
    date != null -> withYear(date)
    else -> ""
  }
  val month = date?.let {
    val year = CivilDay.parts(it)[0]
    val name = words.monthName(it).uppercase(Locale.getDefault())
    if (year == todayYear) name else "$name $year"
  } ?: "DAYS TRACKER"

  val progress: Float?
  val progressNote: String?
  when (view.phase) {
    Phase.UPCOMING -> {
      val target = date
      // The wait began when the countdown was added, or at its last date for one that repeats.
      val start = listOfNotNull(item.from, item.last).filter { target == null || it < target }.maxOrNull()
      if (target != null && start != null && target > start) {
        val done = ((today - start).toFloat() / (target - start)).coerceIn(0f, 1f)
        progress = done
        val percent = Math.round(done * 100)
        val began = if (item.last != null && item.last == start) "Last one ${withYear(start)}" else "Added ${withYear(start)}"
        progressNote = "$began · $percent% of the wait done"
      } else {
        progress = null
        progressNote = null
      }
    }
    Phase.TODAY, Phase.ACTIVITY_TODAY -> {
      progress = 1f
      progressNote = null
    }
    Phase.SINCE -> {
      val goal = nextMilestone(n)
      progress = (n.toFloat() / goal).coerceIn(0f, 1f)
      progressNote = "${words.count(goal - n)} ${plural(goal - n, "day", "days")} to ${words.count(goal)}"
    }
    Phase.ACTIVITY -> {
      val last = item.lastDone
      val due = item.due
      progress = if (last != null && due != null && due > last) ((today - last).toFloat() / (due - last)).coerceIn(0f, 1f) else null
      // What the week looked like, as the line already says when it's due.
      val days = (item.recent + listOfNotNull(item.lastDone)).filter { it in (today - 6)..today }.toSet().size
      progressNote = if (days == 0) "Not done in the last 7 days" else "Done on $days of the last 7 days"
    }
    else -> {
      progress = null
      progressNote = null
    }
  }

  val recent = item.recent.toHashSet()
  val week = BooleanArray(7) { i ->
    val day = today - 6 + i
    when (item.kind) {
      ItemKind.ACTIVITY -> day in recent || day == item.lastDone
      ItemKind.SINCE -> item.start != null && day >= item.start
      ItemKind.COUNTDOWN -> {
        val start = listOfNotNull(item.from, item.last).maxOrNull()
        start != null && day >= start && (date == null || day <= date)
      }
    }
  }

  val code = routeCode(title)
  val (from, to) = when (view.phase) {
    Phase.UPCOMING, Phase.TODAY -> "NOW" to code
    else -> code to "NOW"
  }

  val caption = when (view.phase) {
    Phase.UPCOMING -> "${view.value} ${plural(n, "day", "days")} to $title!"
    Phase.TODAY -> "$title is today!"
    Phase.DONE -> "$title, ${view.value} ${plural(n, "day", "days")} ago"
    Phase.SINCE, Phase.ACTIVITY -> "${view.value} ${plural(n, "day", "days")} of $title"
    Phase.ACTIVITY_TODAY -> "$title, done today!"
    Phase.NOT_YET -> "$title: not yet!"
    Phase.STALE -> title
  }

  return Poster(
    number = view.value,
    isWord = view.isWord || view.value == "–",
    unit = unit,
    shortUnit = shortUnit,
    kicker = kicker,
    title = title,
    line = view.line,
    shortDate = shortDate,
    month = month,
    day = date?.let { CivilDay.parts(it)[2].toString() } ?: "",
    progress = progress,
    progressNote = progressNote,
    week = week,
    from = from,
    to = to,
    caption = caption,
    summary = view.summary,
    phase = view.phase,
  )
}

/** Colour arithmetic for the designs, on ARGB ints. */
internal object Tone {
  fun alpha(c: Int) = c ushr 24 and 0xFF

  fun red(c: Int) = c shr 16 and 0xFF

  fun green(c: Int) = c shr 8 and 0xFF

  fun blue(c: Int) = c and 0xFF

  fun argb(a: Int, r: Int, g: Int, b: Int) = (a shl 24) or (r shl 16) or (g shl 8) or b

  /** [c] with its alpha set, 0 to 1. */
  fun withAlpha(c: Int, a: Float) = (c and 0x00FFFFFF) or ((a * 255).toInt().coerceIn(0, 255) shl 24)

  /** [a] moved [t] of the way towards [b]. */
  fun mix(a: Int, b: Int, t: Float): Int {
    fun ch(x: Int, y: Int) = Math.round(x + (y - x) * t)
    return argb(ch(alpha(a), alpha(b)), ch(red(a), red(b)), ch(green(a), green(b)), ch(blue(a), blue(b)))
  }

  /** WCAG relative luminance, 0 (black) to 1 (white). */
  fun luminance(c: Int): Double {
    fun lin(v: Int): Double {
      val s = v / 255.0
      return if (s <= 0.03928) s / 12.92 else Math.pow((s + 0.055) / 1.055, 2.4)
    }
    return 0.2126 * lin(red(c)) + 0.7152 * lin(green(c)) + 0.0722 * lin(blue(c))
  }

  fun contrast(a: Int, b: Int): Double {
    val (x, y) = luminance(a) to luminance(b)
    return (maxOf(x, y) + 0.05) / (minOf(x, y) + 0.05)
  }

  /** Whichever of [light] and [dark] reads better on [background]. */
  fun on(background: Int, light: Int, dark: Int) = if (contrast(background, light) >= contrast(background, dark)) light else dark

  /** [c], darkened until it reads on [background] at [ratio]:1 (for text in the chosen colour). */
  fun readable(c: Int, background: Int, ratio: Double = 3.0): Int {
    var colour = c
    var step = 0
    while (contrast(colour, background) < ratio && step < 12) {
      colour = mix(colour, 0xFF000000.toInt(), 0.12f)
      step++
    }
    return colour
  }
}
