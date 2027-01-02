package expo.modules.dayswidgets

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Locale

/** The widget studio's rules: what each design says, what Pro unlocks, and the colour maths. */
class StudioModelTest {
  private val words = object : Words {
    override fun count(n: Long) = "%,d".format(Locale.UK, n)

    override fun shortDate(day: Long) = "short:${iso(day)}"

    override fun fullDate(day: Long) = "full:${iso(day)}"

    override fun dayMonth(day: Long) = iso(day).substring(5)

    override fun monthName(day: Long) = "Month${iso(day).substring(5, 7)}"
  }

  private fun day(text: String) = CivilDay.parse(text)!!

  private fun iso(day: Long): String {
    val (y, m, d) = CivilDay.parts(day)
    return "%04d-%02d-%02d".format(y, m, d)
  }

  private val today = day("2027-01-02")

  private fun countdown(date: String, from: String? = null, title: String = "Goa trip", last: String? = null) =
    describe(WidgetItem("event:1", ItemKind.COUNTDOWN, title, dates = listOf(day(date)), from = from?.let(::day), last = last?.let(::day)), today, words)

  @Test
  fun sixteenDesignsSevenFree() {
    assertEquals(16, Template.entries.size)
    assertEquals(7, Template.entries.count { !it.pro })
    assertEquals(setOf(Template.TEAROFF, Template.PAPER, Template.RING, Template.STAMP, Template.GIFTTAG, Template.SUNNY, Template.STREAK), Template.entries.filter { !it.pro }.toSet())
    // Two in each group.
    TemplateGroup.entries.forEach { group -> assertEquals(2, Template.entries.count { it.group == group }) }
    assertEquals(10, StudioColour.entries.size)
  }

  @Test
  fun proDesignsFallBackWithoutPro() {
    val night = WidgetStyle(template = Template.NIGHT, colour = StudioColour.SKY, font = StudioFont.SERIF)
    assertTrue(night.needsPro)
    val free = night.shown(pro = false)
    assertEquals(Template.TEAROFF, free.template)
    assertEquals(StudioColour.SKY, free.colour)
    assertEquals(StudioFont.AUTO, free.font)
    assertEquals(night, night.shown(pro = true))
    // A free design with a Pro font keeps the design.
    assertEquals(Template.RING, WidgetStyle(template = Template.RING, font = StudioFont.MONO).shown(false).template)
    assertFalse(WidgetStyle(template = Template.SUNNY).needsPro)
    // Stickers are Pro too.
    val sticker = WidgetStyle(template = Template.SUNNY, sticker = Sticker.HEART)
    assertTrue(sticker.needsPro)
    assertEquals(Sticker.NONE, sticker.shown(false).sticker)
    assertEquals(Template.SUNNY, sticker.shown(false).template)
  }

  @Test
  fun eachDesignWordsTheCountItsOwnWay() {
    val view = countdown("2027-02-01", from = "2026-12-11")
    assertEquals("30", poster(view, Template.TEAROFF, today, words).number)
    assertEquals("days to go", poster(view, Template.TEAROFF, today, words).unit)
    assertEquals("sleeps to go", poster(view, Template.NIGHT, today, words).unit)
    assertEquals("days to Goa trip", poster(view, Template.PHOTO, today, words).unit)
    assertEquals("DEPARTS IN", poster(view, Template.BOARDING, today, words).kicker)
    assertEquals("DAYS UNTIL", poster(view, Template.PAPER, today, words).kicker)
    assertEquals("30 days to Goa trip!", poster(view, Template.POLAROID, today, words).caption)
    assertEquals("MONTH02", poster(view, Template.TEAROFF, today, words).month)
    assertEquals("02-01", poster(view, Template.RING, today, words).shortDate)
    // One day: singular.
    assertEquals("sleep to go", poster(countdown("2027-01-03"), Template.NIGHT, today, words).unit)
  }

  @Test
  fun todayIsAWord() {
    val p = poster(countdown("2027-01-02"), Template.STAMP, today, words)
    assertEquals("Today", p.number)
    assertTrue(p.isWord)
    assertEquals(1f, p.progress)
    assertEquals("Goa trip is today!", poster(countdown("2027-01-02"), Template.POLAROID, today, words).caption)
  }

  @Test
  fun progressRunsFromWhenTheWaitBegan() {
    // Added 22 days ago, 30 to go: 22 of 52 days done.
    val p = poster(countdown("2027-02-01", from = "2026-12-11"), Template.RING, today, words)
    assertEquals(22f / 52f, p.progress!!, 0.0001f)
    assertEquals("Added 12-11 2026 · 42% of the wait done", p.progressNote)
    // A repeating one waits from its last date when that's later.
    val repeat = poster(countdown("2027-02-01", from = "2026-06-01", last = "2026-12-22"), Template.RING, today, words)
    assertEquals(11f / 41f, repeat.progress!!, 0.0001f)
    // Nothing to measure from.
    assertNull(poster(countdown("2027-02-01"), Template.RING, today, words).progress)
  }

  @Test
  fun sinceDaysHeadForTheNextMilestone() {
    val view = describe(WidgetItem("event:2", ItemKind.SINCE, "No sugar", start = day("2026-11-21")), today, words)
    val p = poster(view, Template.STREAK, today, words)
    assertEquals("42", p.number)
    assertEquals("days since", p.unit)
    assertEquals(42f / 50f, p.progress!!, 0.0001f)
    assertEquals("8 days to 50", p.progressNote)
    assertArrayEquals(BooleanArray(7) { true }, p.week)
    assertEquals("NOW", p.to)
    assertEquals(100L, nextMilestone(50))
    assertEquals(2000L, nextMilestone(1234))
  }

  @Test
  fun streakSquaresShowTheLastWeekOfLogs() {
    val item = WidgetItem("activity:1", ItemKind.ACTIVITY, "Gym", lastDone = today - 1, recent = listOf(today - 1, today - 3, today - 6))
    val p = poster(describe(item, today, words), Template.STREAK, today, words)
    assertArrayEquals(booleanArrayOf(true, false, false, true, false, true, false), p.week)
    assertEquals("1", p.number)
    assertEquals("day since", p.unit)
    assertEquals("Done on 3 of the last 7 days", p.progressNote)
  }

  @Test
  fun photoUnitDropsTheTitleWhereTheTitleIsShown() {
    val view = describe(WidgetItem("event:1", ItemKind.COUNTDOWN, "Goa trip", dates = listOf(day("2027-02-01"))), today, words)
    val p = poster(view, Template.PHOTO, today, words)
    assertEquals("days to Goa trip", p.unit)
    assertEquals("days to go", p.shortUnit)
    assertEquals("1", p.day)
  }

  @Test
  fun routeCodesComeFromTheTitle() {
    assertEquals("GOA", routeCode("Goa trip"))
    assertEquals("MAY", routeCode("Maya turns 30"))
    assertEquals("NYC", routeCode("NY City"))
    assertEquals("DAY", routeCode("2027"))
  }

  @Test
  fun coloursReadOnTheirBackgrounds() {
    // Butter is light: text on it is ink, not cream.
    assertEquals(Hue.INK, Tone.on(StudioColour.BUTTER.argb, Hue.CREAM, Hue.INK))
    assertEquals(Hue.CREAM, Tone.on(StudioColour.SKY.argb, Hue.CREAM, Hue.INK))
    for (colour in StudioColour.entries) {
      val on = Tone.on(colour.argb, Hue.CREAM, Hue.INK)
      assertTrue("${colour.label} text", Tone.contrast(colour.argb, on) >= 4.5)
      assertTrue("${colour.label} on cream", Tone.contrast(Tone.readable(colour.argb, Hue.CREAM), Hue.CREAM) >= 3.0)
    }
    assertEquals(0xFF808080.toInt(), Tone.mix(0xFF000000.toInt(), 0xFFFFFFFF.toInt(), 0.5f))
  }
}
