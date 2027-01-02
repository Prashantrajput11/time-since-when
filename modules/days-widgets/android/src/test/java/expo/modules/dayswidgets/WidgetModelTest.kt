package expo.modules.dayswidgets

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.Locale

/** The same cases as the app's tests for event-view.ts, activity-view.ts and home-list.ts, where they overlap. */
class WidgetModelTest {
  private val words = object : Words {
    override fun count(n: Long) = "%,d".format(Locale.UK, n)

    override fun shortDate(day: Long) = "short:${iso(day)}"

    override fun fullDate(day: Long) = "full:${iso(day)}"

    override fun dayMonth(day: Long) = "dm:${iso(day)}"

    override fun monthName(day: Long) = "month:${iso(day).substring(5, 7)}"
  }

  private fun day(text: String) = CivilDay.parse(text)!!

  private fun iso(day: Long): String {
    val (y, m, d) = CivilDay.parts(day)
    return "%04d-%02d-%02d".format(y, m, d)
  }

  private val collator = titleCollator(Locale.UK)

  private fun countdown(key: String, vararg dates: String, last: String? = null, more: Boolean = false, repeat: String? = null, favourite: Boolean = false) =
    WidgetItem(key, ItemKind.COUNTDOWN, key, favourite = favourite, dates = dates.map(::day), last = last?.let(::day), more = more, repeat = repeat)

  private fun since(key: String, start: String, favourite: Boolean = false) =
    WidgetItem(key, ItemKind.SINCE, key, favourite = favourite, start = day(start))

  private fun activity(key: String, lastDone: String?, due: String? = null) =
    WidgetItem(key, ItemKind.ACTIVITY, key, lastDone = lastDone?.let(::day), due = due?.let(::day))

  private val today = "2026-12-11"

  private fun view(item: WidgetItem) = describe(item, day(today), words)

  @Test
  fun dayNumbersMatchTheCalendar() {
    assertEquals(0L, CivilDay.of(1970, 1, 1))
    assertEquals(-1L, CivilDay.of(1969, 12, 31))
    assertEquals(20_433L, day("2025-12-11"))
    assertEquals(366L, day("2024-03-01") - day("2023-03-01"))
    assertArrayEquals(intArrayOf(2024, 2, 29), CivilDay.parts(day("2024-02-29")))
    // Every year the app allows (1 to 9999, as in civil-date.ts) survives a round trip.
    for (n in day("0001-01-01")..day("9999-12-31") step 997) assertEquals(n, day(iso(n)))
    assertEquals(day("9999-12-31"), day(iso(day("9999-12-31"))))
  }

  @Test
  fun parseRejectsDatesThatDoNotExist() {
    assertNull(CivilDay.parse("2025-02-29"))
    assertNull(CivilDay.parse("2026-04-31"))
    assertNull(CivilDay.parse("2026-13-01"))
    assertNull(CivilDay.parse("11/12/2026"))
    assertNull(CivilDay.parse(null))
  }

  @Test
  fun todayUsesTheLocalCalendarDate() {
    val lateEvening = GregorianCalendar(2026, Calendar.DECEMBER, 11, 23, 59)
    assertEquals(day("2026-12-11"), CivilDay.today(lateEvening))
  }

  @Test
  fun countdownCountsDaysLeftToTheNextDate() {
    val v = view(countdown("Goa", "2026-12-25", repeat = "every year"))
    assertEquals("14", v.value)
    assertEquals("days left", v.unit)
    assertEquals("short:2026-12-25 · every year", v.line)
    assertEquals("Goa, 14 days left, short:2026-12-25 · every year", v.summary)
  }

  @Test
  fun countdownSaysTodayOnTheDay() {
    val v = view(countdown("Party", "2026-12-11"))
    assertEquals("Today", v.value)
    assertEquals("", v.unit)
    assertTrue(v.isWord)
  }

  @Test
  fun countdownUsesOneDayInTheSingular() {
    assertEquals("day left", view(countdown("Eve", "2026-12-12")).unit)
  }

  @Test
  fun countdownMovesOnToTheNextListedDateAfterOnePasses() {
    // Listed when the snapshot was made; both of the earlier dates have passed since.
    val v = view(countdown("Bins", "2026-12-04", "2026-12-08", "2026-12-15", more = true))
    assertEquals("4", v.value)
  }

  @Test
  fun passedCountdownIsDone() {
    val oneOff = view(countdown("Exam", "2026-12-01"))
    assertEquals("10", oneOff.value)
    assertEquals("days ago", oneOff.unit)
    assertEquals("short:2026-12-01", oneOff.line)
    assertTrue(oneOff.summary.contains(", done,"))

    val ended = view(countdown("Course", last = "2026-12-10"))
    assertEquals("1", ended.value)
    assertEquals("day ago", ended.unit)
  }

  @Test
  fun seriesThatOutranItsListedDatesAsksForTheApp() {
    val v = view(countdown("Daily", "2026-10-01", "2026-10-02", more = true))
    assertEquals("–", v.value)
    assertEquals("Open Days Tracker to update", v.line)
  }

  @Test
  fun sinceCountsDaysFromItsDate() {
    val v = view(since("Together", "2020-02-14"))
    assertEquals("2,492", v.value)
    assertEquals("days", v.unit)
    assertEquals("Since full:2020-02-14", v.line)

    val ahead = view(since("Soon", "2026-12-14"))
    assertEquals("3", ahead.value)
    assertEquals("days to go", ahead.unit)
  }

  @Test
  fun activityShowsDaysSinceAndWhenItIsDue() {
    val due = view(activity("Haircut", "2026-11-17", due = "2026-12-15"))
    assertEquals("24", due.value)
    assertEquals("days since", due.unit)
    assertEquals("Due in 4 days", due.line)
    assertEquals("Haircut, 24 days since, last done full:2026-11-17, due in 4 days", due.summary)

    assertEquals("Due tomorrow", view(activity("A", "2026-12-01", due = "2026-12-12")).line)
    assertEquals("Due today", view(activity("A", "2026-12-01", due = "2026-12-11")).line)
    assertEquals("Overdue by 1 day", view(activity("A", "2026-12-01", due = "2026-12-10")).line)
    assertEquals("Overdue by 3 days", view(activity("A", "2026-12-01", due = "2026-12-08")).line)
    assertTrue(view(activity("A", "2026-12-01", due = "2026-12-08")).urgent)
    assertFalse(view(activity("A", "2026-12-01", due = "2026-12-11")).urgent)
    assertFalse(view(countdown("Exam", "2026-12-01")).urgent)
  }

  @Test
  fun activityWithoutTargetOrLogs() {
    val noTarget = view(activity("Plants", "2026-12-01"))
    assertEquals("Last done full:2026-12-01", noTarget.line)

    val today = view(activity("Run", "2026-12-11"))
    assertEquals("Today", today.value)
    assertEquals("Run, done today", today.summary)

    val never = view(activity("Dentist", null))
    assertEquals("Not yet", never.value)
    assertEquals("Waiting for the first log", never.line)
  }

  @Test
  fun automaticOrderFollowsHome() {
    val snapshot = Snapshot(
      listOf(
        countdown("Done", "2026-12-01"),
        since("Since", "2020-01-01"),
        activity("Never", null),
        activity("Overdue", "2026-11-01", due = "2026-12-01"),
        activity("No target", "2026-11-01"),
        countdown("Later", "2027-01-01"),
        countdown("Soon", "2026-12-20"),
        countdown("Today", "2026-12-11"),
        since("Favourite", "2025-01-01", favourite = true),
      ),
    )
    val order = sortedViews(snapshot, day(today), words, collator).map { it.item.title }
    assertEquals(listOf("Favourite", "Today", "Soon", "Later", "Overdue", "No target", "Never", "Since", "Done"), order)
  }

  @Test
  fun equalRanksSortByTitleIgnoringCase() {
    val snapshot = Snapshot(listOf(countdown("beta", "2026-12-20"), countdown("Alpha", "2026-12-20")))
    assertEquals(listOf("Alpha", "beta"), sortedViews(snapshot, day(today), words, collator).map { it.item.title })
  }

  @Test
  fun slotsKeepPickedOrderAndMarkMissingItems() {
    val snapshot = Snapshot(listOf(countdown("a", "2026-12-20"), countdown("b", "2026-12-12"), countdown("c", "2026-12-13")))
    val auto = slotsFor(WidgetConfig(), snapshot, day(today), words, max = 2, collator = collator)
    assertEquals(listOf("b", "c"), auto.map { (it as Slot.Shown).view.item.key })

    val picked = slotsFor(WidgetConfig(keys = listOf("c", "gone", "a", "b")), snapshot, day(today), words, max = 3, collator = collator)
    assertEquals("c", (picked[0] as Slot.Shown).view.item.key)
    assertEquals("gone", (picked[1] as Slot.Missing).key)
    assertEquals("a", (picked[2] as Slot.Shown).view.item.key)
    assertEquals(3, picked.size)
  }

  @Test
  fun unknownSettingsFallBackToDefaults() {
    assertEquals(WidgetTheme.SYSTEM, WidgetTheme.of("purple"))
    assertNull(Template.of("sparkles"))
    assertEquals(Template.TEAROFF, WidgetStyle().template)
    assertEquals(StudioColour.CORAL, WidgetStyle().colour)
    assertEquals(ItemKind.SINCE, ItemKind.of("since"))
    assertNull(ItemKind.of("milestone"))
  }
}
