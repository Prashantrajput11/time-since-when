package expo.modules.dayswidgets

import java.text.Collator
import java.util.Calendar
import java.util.Locale

/*
 * What a widget shows, worked out from the app's snapshot and today's date.
 *
 * No Android APIs here, so it runs in plain JVM unit tests. The wording and order
 * follow the app: src/features/events/event-view.ts, src/features/activities/activity-view.ts
 * and compareItems in src/features/home/home-list.ts. Change them together.
 */

/** Calendar dates as day numbers (whole days since 1970-01-01), like src/domain/calculations/civil-date.ts. */
internal object CivilDay {
  private val pattern = Regex("""(\d{4})-(\d{2})-(\d{2})""")

  /** 'YYYY-MM-DD' to a day number; null if it isn't one. */
  fun parse(text: String?): Long? {
    val match = text?.let(pattern::matchEntire) ?: return null
    val (year, month, day) = match.destructured.toList().map(String::toInt)
    if (month !in 1..12 || day !in 1..31) return null
    val number = of(year, month, day)
    // Rejects days a month doesn't have, such as 31 April.
    return if (parts(number)[2] == day) number else null
  }

  /** Days from a civil date (Howard Hinnant's days_from_civil). */
  fun of(year: Int, month: Int, day: Int): Long {
    val y = (if (month <= 2) year - 1 else year).toLong()
    val era = Math.floorDiv(y, 400L)
    val yearOfEra = y - era * 400
    val dayOfYear = (153 * ((month + 9) % 12) + 2) / 5 + day - 1
    val dayOfEra = yearOfEra * 365 + yearOfEra / 4 - yearOfEra / 100 + dayOfYear
    return era * 146097 + dayOfEra - 719468
  }

  /** Year, month (1–12) and day of a day number. */
  fun parts(dayNumber: Long): IntArray {
    val z = dayNumber + 719468
    val era = Math.floorDiv(z, 146097L)
    val dayOfEra = z - era * 146097
    val yearOfEra = (dayOfEra - dayOfEra / 1460 + dayOfEra / 36524 - dayOfEra / 146096) / 365
    val dayOfYear = dayOfEra - (365 * yearOfEra + yearOfEra / 4 - yearOfEra / 100)
    val shiftedMonth = (5 * dayOfYear + 2) / 153
    val day = (dayOfYear - (153 * shiftedMonth + 2) / 5 + 1).toInt()
    val month = (if (shiftedMonth < 10) shiftedMonth + 3 else shiftedMonth - 9).toInt()
    val year = (yearOfEra + era * 400 + if (month <= 2) 1 else 0).toInt()
    return intArrayOf(year, month, day)
  }

  /** Today on the phone's clock, in its current time zone. */
  fun today(now: Calendar = Calendar.getInstance()): Long =
    of(now.get(Calendar.YEAR), now.get(Calendar.MONTH) + 1, now.get(Calendar.DAY_OF_MONTH))
}

internal enum class ItemKind(val id: String, val label: String) {
  COUNTDOWN("countdown", "Countdown"),
  SINCE("since", "Since"),
  ACTIVITY("activity", "Activity");

  companion object {
    fun of(id: String?): ItemKind? = entries.firstOrNull { it.id == id }
  }
}

/** A light and a dark version of the same thing. */
internal class Shades<T>(val light: T, val dark: T)

/** An item's colour (src/theme/tokens.ts `palette`), as ARGB. Snapshots before version 2 have no strip: it is then the ink. */
internal class Swatch(val tint: Int, val ink: Int, val strip: Int = ink, val onStrip: Int = tint)

/** The user's accent colour (src/theme/tokens.ts `accents`), as ARGB. */
internal class AccentColours(val strong: Int, val tint: Int, val onStrong: Int)

/** One countdown, since day or activity, as the app wrote it. */
internal class WidgetItem(
  /** 'event:<id>' or 'activity:<id>', as Home keys them. */
  val key: String,
  val kind: ItemKind,
  val title: String,
  val category: String? = null,
  val favourite: Boolean = false,
  /** Opens the item in the app. */
  val link: String? = null,
  val colours: Shades<Swatch>? = null,
  /** Countdowns: the next dates, from the day the snapshot was made, ascending. */
  val dates: List<Long> = emptyList(),
  /** Countdowns: the last date before the snapshot was made. */
  val last: Long? = null,
  /** Countdowns: the series goes on after the last of `dates`. */
  val more: Boolean = false,
  /** Countdowns: 'every year', added to the date line. */
  val repeat: String? = null,
  /** Since days: the date counted from. */
  val start: Long? = null,
  /** Activities: the latest log. */
  val lastDone: Long? = null,
  /** Activities: when the target says it's next due. */
  val due: Long? = null,
  /** Countdowns: the day it was added, where its progress starts ([progressOf]). */
  val createdOn: Long? = null,
  /** The cover photo, a file in the app's storage (Memories). */
  val photo: String? = null,
)

internal class Snapshot(
  val items: List<WidgetItem>,
  val accent: Shades<AccentColours>? = null,
  /** Opens the app's "new countdown" screen. */
  val newLink: String? = null,
  /** Opens Days Tracker Pro in the app. */
  val proLink: String? = null,
  val access: WidgetAccess = WidgetAccess.NONE,
)

/** Numbers and dates in the phone's language. */
internal interface Words {
  fun count(n: Long): String

  /** 'Fri, 25 Dec' */
  fun shortDate(day: Long): String

  /** '14 Feb 2020' */
  fun fullDate(day: Long): String
}

/** How one item looks today. */
internal class ItemView(
  val item: WidgetItem,
  /** The big number or word: '14', '2,492', 'Today', 'Not yet'. */
  val value: String,
  /** Next to it: 'days left', 'days since', or empty. */
  val unit: String,
  /** 'Fri, 25 Dec', 'Since 14 Feb 2020', 'Due in 3 days'. */
  val line: String,
  /** For screen readers. */
  val summary: String,
  /** Lower comes first; see [compareViews]. */
  val rank: LongArray,
  /** The line is a warning (an overdue activity), shown in the danger colour as in the app. */
  val urgent: Boolean = false,
) {
  /** A word, which needs a smaller size than a number. */
  val isWord: Boolean get() = value.any(Char::isLetter)
}

private fun dayUnit(n: Long) = if (Math.abs(n) == 1L) "day" else "days"

internal fun describe(item: WidgetItem, today: Long, words: Words): ItemView =
  when (item.kind) {
    ItemKind.COUNTDOWN -> describeCountdown(item, today, words)
    ItemKind.SINCE -> describeSince(item, today, words)
    ItemKind.ACTIVITY -> describeActivity(item, today, words)
  }

private fun describeCountdown(item: WidgetItem, today: Long, words: Words): ItemView {
  val repeat = item.repeat?.let { " · $it" } ?: ""
  val next = item.dates.firstOrNull { it >= today }
  if (next != null) {
    val line = words.shortDate(next) + repeat
    val left = next - today
    if (left == 0L) return ItemView(item, "Today", "", line, "${item.title}, today, $line", longArrayOf(0, 0, 0))
    val value = words.count(left)
    val unit = "${dayUnit(left)} left"
    return ItemView(item, value, unit, line, "${item.title}, $value $unit, $line", longArrayOf(1, 0, left))
  }
  val last = (item.dates + listOfNotNull(item.last)).filter { it < today }.maxOrNull()
  if (item.more || last == null) {
    // The series goes on past the dates the app listed: only the app can work out the next one.
    return ItemView(item, "–", "", "Open Days Tracker to update", "${item.title}, open Days Tracker to update", longArrayOf(5, 0, 0))
  }
  val ago = today - last
  val value = words.count(ago)
  val unit = "${dayUnit(ago)} ago"
  val line = words.shortDate(last) + repeat
  return ItemView(item, value, unit, line, "${item.title}, $value $unit, done, $line", longArrayOf(4, 0, ago))
}

private fun describeSince(item: WidgetItem, today: Long, words: Words): ItemView {
  val start = item.start ?: today
  val days = today - start
  val line = "Since ${words.fullDate(start)}"
  return if (days < 0) {
    val value = words.count(-days)
    val unit = "${dayUnit(-days)} to go"
    ItemView(item, value, unit, line, "${item.title}, $value $unit, $line", longArrayOf(1, 0, -days))
  } else {
    val value = words.count(days)
    val unit = dayUnit(days)
    ItemView(item, value, unit, line, "${item.title}, $value $unit, $line", longArrayOf(3, 0, days))
  }
}

private fun describeActivity(item: WidgetItem, today: Long, words: Words): ItemView {
  val lastDone = item.lastDone
    ?: return ItemView(item, "Not yet", "", "Waiting for the first log", "${item.title}, not logged yet", longArrayOf(2, 2, 0))

  val since = today - lastDone
  val (value, unit, spoken) =
    if (since <= 0) {
      Triple("Today", "", "done today")
    } else {
      val count = words.count(since)
      val unit = "${dayUnit(since)} since"
      Triple(count, unit, "$count $unit")
    }

  val dueIn = item.due?.let { it - today }
  val dueText = when {
    dueIn == null -> null
    dueIn == 0L -> "Due today"
    dueIn == 1L -> "Due tomorrow"
    dueIn > 0 -> "Due in ${words.count(dueIn)} days"
    else -> "Overdue by ${words.count(-dueIn)} ${dayUnit(-dueIn)}"
  }
  val line = dueText ?: "Last done ${words.fullDate(lastDone)}"

  val summary = buildList {
    add(item.title)
    add(spoken)
    if (value != "Today") add("last done ${words.fullDate(lastDone)}")
    dueText?.let { add(it.lowercase(Locale.ROOT)) }
  }.joinToString(", ")

  val rank = if (dueIn != null) longArrayOf(2, 0, dueIn) else longArrayOf(2, 1, -since)
  return ItemView(item, value, unit, line, summary, rank, urgent = dueIn != null && dueIn < 0)
}

/**
 * Home's order: favourites first, then today, countdowns by how soon they come,
 * activities (most pressing first), "since" days, finished countdowns; then by title.
 */
internal fun compareViews(collator: Collator): Comparator<ItemView> = Comparator { a, b ->
  if (a.item.favourite != b.item.favourite) return@Comparator if (a.item.favourite) -1 else 1
  for (i in 0 until minOf(a.rank.size, b.rank.size)) {
    val byRank = a.rank[i].compareTo(b.rank[i])
    if (byRank != 0) return@Comparator byRank
  }
  collator.compare(a.item.title, b.item.title)
}

internal fun titleCollator(locale: Locale = Locale.getDefault()): Collator =
  Collator.getInstance(locale).apply { strength = Collator.PRIMARY }

/** Every item, in Home's order. */
internal fun sortedViews(snapshot: Snapshot, today: Long, words: Words, collator: Collator = titleCollator()): List<ItemView> =
  snapshot.items.map { describe(it, today, words) }.sortedWith(compareViews(collator))

internal enum class WidgetTheme(val id: String) {
  SYSTEM("system"), LIGHT("light"), DARK("dark");

  companion object {
    fun of(id: String?) = entries.firstOrNull { it.id == id } ?: SYSTEM
  }
}

internal enum class WidgetBackground(val id: String) {
  /** The app's cream (or espresso) paper. */
  PAPER("paper"),

  /** The item's colour on the small widget; the accent tint on the others. */
  COLOUR("colour"),

  /** Paper, partly see-through. */
  CLEAR("clear");

  companion object {
    fun of(id: String?) = entries.firstOrNull { it.id == id } ?: PAPER
  }
}

internal enum class WidgetLayout(val id: String) {
  DETAILED("detailed"), COMPACT("compact");

  companion object {
    fun of(id: String?) = entries.firstOrNull { it.id == id } ?: DETAILED
  }
}

/** What one placed widget shows, chosen in [WidgetConfigActivity]. */
internal data class WidgetConfig(
  /** Item keys in the order picked. Empty means automatic: Home's order. */
  val keys: List<String> = emptyList(),
  val theme: WidgetTheme = WidgetTheme.SYSTEM,
  val background: WidgetBackground = WidgetBackground.PAPER,
  val layout: WidgetLayout = WidgetLayout.DETAILED,
  /** The design chosen. Widgets saved before 2.0 have none: [WidgetStyle.LEGACY], the look they always had. */
  val style: WidgetStyle = WidgetStyle.LEGACY,
) {
  val isAutomatic: Boolean get() = keys.isEmpty()
}

/** One place in a widget: an item, or one that was picked but has since been deleted or archived. */
internal sealed interface Slot {
  class Shown(val view: ItemView) : Slot

  class Missing(val key: String) : Slot
}

/** At most [max] slots for a widget: Home's first items, or the ones picked, in the order picked. */
internal fun slotsFor(config: WidgetConfig, snapshot: Snapshot, today: Long, words: Words, max: Int, collator: Collator = titleCollator()): List<Slot> {
  if (config.isAutomatic) return sortedViews(snapshot, today, words, collator).take(max).map(Slot::Shown)
  val byKey = snapshot.items.associateBy(WidgetItem::key)
  return config.keys.take(max).map { key -> byKey[key]?.let { Slot.Shown(describe(it, today, words)) } ?: Slot.Missing(key) }
}
