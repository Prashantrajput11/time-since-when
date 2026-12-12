package expo.modules.dayswidgets

import android.content.Context
import android.graphics.Color
import android.text.format.DateFormat
import org.json.JSONArray
import org.json.JSONObject
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.GregorianCalendar
import java.util.Locale

/**
 * The app's snapshot (written by setSnapshot from src/services/widgets) and each
 * placed widget's settings, kept in the app's private SharedPreferences.
 */
internal object WidgetStore {
  private const val FILE = "expo.modules.dayswidgets"
  private const val SNAPSHOT = "snapshot"
  private const val CONFIG_PREFIX = "widget."

  /** The format src/features/widgets/widget-snapshot.ts writes. */
  private const val SNAPSHOT_VERSION = 1

  private fun prefs(context: Context) = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  fun saveSnapshot(context: Context, json: String) {
    prefs(context).edit().putString(SNAPSHOT, json).apply()
  }

  @Volatile private var cached: Pair<String, Snapshot?>? = null

  /** Null until the app has written one (or if it can't be read). */
  fun snapshot(context: Context): Snapshot? {
    val json = prefs(context).getString(SNAPSHOT, null) ?: return null
    cached?.let { (text, snapshot) -> if (text == json) return snapshot }
    val snapshot = runCatching { parseSnapshot(JSONObject(json)) }.getOrNull()
    cached = json to snapshot
    return snapshot
  }

  fun hasConfig(context: Context, appWidgetId: Int) = prefs(context).contains(CONFIG_PREFIX + appWidgetId)

  fun config(context: Context, appWidgetId: Int): WidgetConfig {
    val json = prefs(context).getString(CONFIG_PREFIX + appWidgetId, null) ?: return WidgetConfig()
    return runCatching {
      val obj = JSONObject(json)
      WidgetConfig(
        keys = obj.optJSONArray("keys")?.strings().orEmpty(),
        theme = WidgetTheme.of(obj.optString("theme")),
        background = WidgetBackground.of(obj.optString("background")),
        layout = WidgetLayout.of(obj.optString("layout")),
      )
    }.getOrDefault(WidgetConfig())
  }

  fun saveConfig(context: Context, appWidgetId: Int, config: WidgetConfig) {
    val json = JSONObject()
      .put("keys", JSONArray(config.keys))
      .put("theme", config.theme.id)
      .put("background", config.background.id)
      .put("layout", config.layout.id)
    prefs(context).edit().putString(CONFIG_PREFIX + appWidgetId, json.toString()).apply()
  }

  fun forget(context: Context, appWidgetIds: IntArray) {
    prefs(context).edit().apply { appWidgetIds.forEach { remove(CONFIG_PREFIX + it) } }.apply()
  }

  private fun parseSnapshot(obj: JSONObject): Snapshot? {
    if (obj.optInt("version") != SNAPSHOT_VERSION) return null
    val items = obj.optJSONArray("items") ?: return null
    return Snapshot(
      items = (0 until items.length()).mapNotNull { items.optJSONObject(it)?.let(::parseItem) },
      accent = obj.optJSONObject("accent")?.let { shades(it, ::parseAccent) },
      newLink = obj.stringOrNull("newLink"),
    )
  }

  private fun parseItem(obj: JSONObject): WidgetItem? {
    val kind = ItemKind.of(obj.optString("kind")) ?: return null
    val key = obj.stringOrNull("key") ?: return null
    val item = WidgetItem(
      key = key,
      kind = kind,
      title = obj.optString("title"),
      category = obj.stringOrNull("category"),
      favourite = obj.optBoolean("favourite"),
      link = obj.stringOrNull("link"),
      colours = obj.optJSONObject("colours")?.let { shades(it, ::parseSwatch) },
      dates = obj.optJSONArray("dates")?.strings().orEmpty().mapNotNull(CivilDay::parse).sorted(),
      last = CivilDay.parse(obj.stringOrNull("last")),
      more = obj.optBoolean("more"),
      repeat = obj.stringOrNull("repeat"),
      start = CivilDay.parse(obj.stringOrNull("start")),
      lastDone = CivilDay.parse(obj.stringOrNull("lastDone")),
      due = CivilDay.parse(obj.stringOrNull("due")),
    )
    // A since day needs its date; the other kinds show something sensible without one.
    return if (kind == ItemKind.SINCE && item.start == null) null else item
  }

  private fun parseSwatch(obj: JSONObject): Swatch? {
    return Swatch(tint = colour(obj, "tint") ?: return null, ink = colour(obj, "ink") ?: return null)
  }

  private fun parseAccent(obj: JSONObject): AccentColours? {
    return AccentColours(
      strong = colour(obj, "strong") ?: return null,
      tint = colour(obj, "tint") ?: return null,
      onStrong = colour(obj, "onStrong") ?: return null,
    )
  }

  private fun <T> shades(obj: JSONObject, parse: (JSONObject) -> T?): Shades<T>? {
    val light = obj.optJSONObject("light")?.let(parse) ?: return null
    val dark = obj.optJSONObject("dark")?.let(parse) ?: return null
    return Shades(light, dark)
  }

  private fun colour(obj: JSONObject, name: String): Int? =
    obj.stringOrNull(name)?.let { runCatching { Color.parseColor(it) }.getOrNull() }

  private fun JSONObject.stringOrNull(name: String): String? =
    if (isNull(name)) null else optString(name).takeIf { it.isNotEmpty() }

  private fun JSONArray.strings(): List<String> = (0 until length()).mapNotNull { i -> optString(i).takeIf { it.isNotEmpty() } }
}

/** [Words] in the phone's language, like the app's src/lib/format-date.ts. */
internal class AndroidWords(locale: Locale = Locale.getDefault()) : Words {
  private val counts = NumberFormat.getIntegerInstance(locale)
  private val short = SimpleDateFormat(DateFormat.getBestDateTimePattern(locale, "EEEdMMM"), locale)
  private val full = SimpleDateFormat(DateFormat.getBestDateTimePattern(locale, "dMMMy"), locale)

  override fun count(n: Long): String = counts.format(n)

  override fun shortDate(day: Long): String = short.format(noon(day))

  override fun fullDate(day: Long): String = full.format(noon(day))

  /** Noon, so no time-zone shift can move it to another day. */
  private fun noon(day: Long): Date {
    val (year, month, dayOfMonth) = CivilDay.parts(day)
    return GregorianCalendar(year, month - 1, dayOfMonth, 12, 0).time
  }
}
