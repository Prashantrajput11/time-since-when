package expo.modules.dayswidgets

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * The cases the app's TypeScript must agree with (src/features/widgets/__tests__/widget-parity.test.ts
 * reads the same file): the designs, who may use them, and progress.
 */
class WidgetParityTest {
  private val fixture = JSONObject(javaClass.classLoader!!.getResource("widget-parity.json")!!.readText())

  private fun JSONObject.list(name: String): List<JSONObject> = getJSONArray(name).let { array -> (0 until array.length()).map(array::getJSONObject) }

  private fun JSONObject.stringOrNull(name: String): String? = if (isNull(name)) null else getString(name)

  @Test
  fun designsMatchTheApp() {
    val expected = fixture.list("styles").map { listOf(it.getString("id"), it.getString("name"), it.getString("tier"), it.getBoolean("usesBackground")) }
    val actual = WidgetStyle.entries.map { listOf(it.id, it.label, it.tier.name.lowercase(), it.usesBackground) }
    assertEquals(expected, actual)
    assertEquals(fixture.getString("fallback"), WidgetStyle.FALLBACK.id)
    assertEquals(fixture.getString("defaultNew"), WidgetStyle.DEFAULT_NEW.id)
  }

  @Test
  fun proDesignsFallBackWithoutPro() {
    for (case in fixture.list("effectiveStyle")) {
      val preferred = WidgetStyle.of(case.stringOrNull("preferred"))
      assertEquals(case.toString(), case.getString("expected"), effectiveStyle(preferred, case.getBoolean("pro")).id)
    }
  }

  @Test
  fun offersProDesignsOnlyOnceOnSale() {
    assertEquals(listOf("legacy", "calendar_classic", "minimal"), WidgetStyle.offered(false).map { it.id })
    assertEquals(9, WidgetStyle.offered(true).size)
  }

  @Test
  fun judgesProAsTheAppDoes() {
    for (case in fixture.list("access")) {
      val access = WidgetStore.parseAccess(case.getJSONObject("access"))
      assertEquals(case.getString("name"), case.getBoolean("expected"), hasPro(access, case.getLong("now")))
    }
  }

  @Test
  fun neverTrustsAnOddVerdict() {
    assertEquals(false, hasPro(WidgetStore.parseAccess(JSONObject("""{"plan":"forever"}""")), 0))
    assertEquals(false, hasPro(WidgetStore.parseAccess(JSONObject("""{"plan":"subscription"}""")), 0))
    assertEquals(false, hasPro(WidgetAccess.NONE, 0))
  }

  @Test
  fun progressMatchesTheApp() {
    for (case in fixture.list("progress")) {
      val item = WidgetStore.parseItem(case.getJSONObject("item"))!!
      val today = CivilDay.parse(case.getString("today"))!!
      val progress = progressOf(item, today)
      if (case.isNull("expected")) {
        assertNull(case.getString("name"), progress)
      } else {
        assertEquals(case.getString("name"), case.getDouble("expected"), progress!!, 1e-12)
      }
    }
  }

  @Test
  fun aWidgetSavedBefore2KeepsItsLook() {
    val old = WidgetStore.parseConfig("""{"keys":["event:a"],"theme":"dark","background":"clear","layout":"compact"}""")
    assertEquals(WidgetStyle.LEGACY, old.style)
    assertEquals(WidgetTheme.DARK, old.theme)
    assertEquals(listOf("event:a"), old.keys)
    assertEquals(WidgetStyle.LEGACY, WidgetStore.parseConfig("""{"style":"from_a_newer_app"}""").style)
    assertEquals(WidgetConfig(), WidgetStore.parseConfig("not json"))
  }

  @Test
  fun settingsSurviveARoundTrip() {
    val config = WidgetConfig(listOf("event:a", "activity:b"), WidgetTheme.LIGHT, WidgetBackground.COLOUR, WidgetLayout.COMPACT, WidgetStyle.ORBIT)
    assertEquals(config, WidgetStore.parseConfig(WidgetStore.configJson(config)))
  }

  @Test
  fun fillsCellsHonestly() {
    assertEquals(0, filledCells(0.0, 48))
    assertEquals(1, filledCells(0.001, 48))
    assertEquals(24, filledCells(0.5, 48))
    assertEquals(47, filledCells(0.999, 48))
    assertEquals(48, filledCells(1.0, 48))
  }
}
