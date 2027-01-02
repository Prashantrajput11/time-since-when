package expo.modules.dayswidgets

import android.content.Context
import android.graphics.Color
import android.net.Uri
import java.io.File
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
  private const val PENDING_PREFIX = "pending."
  private const val LAST_DESIGN = "lastDesign"

  /** The format src/features/widgets/widget-snapshot.ts writes. */
  private const val SNAPSHOT_VERSION = 2

  /**
   * Version 1 only lacks fields that 2 added (Pro, the wait's start, photos, recent logs),
   * so a widget still reads the one an older app left until the updated app sends its own.
   */
  private const val OLDEST_READABLE = 1

  /** Where the studio keeps the photos chosen for widgets. */
  fun photoFolder(context: Context): File = File(context.filesDir, "widget-photos").apply { mkdirs() }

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

  fun config(context: Context, appWidgetId: Int): WidgetConfig =
    prefs(context).getString(CONFIG_PREFIX + appWidgetId, null)?.let(::parseConfig) ?: WidgetConfig()

  fun saveConfig(context: Context, appWidgetId: Int, config: WidgetConfig) {
    val json = configJson(config)
    prefs(context).edit().putString(CONFIG_PREFIX + appWidgetId, json).putString(LAST_DESIGN, json).apply()
  }

  /** The design last saved, which a new widget starts from. */
  fun lastDesign(context: Context): WidgetConfig? = prefs(context).getString(LAST_DESIGN, null)?.let(::parseConfig)

  /** Keeps a design for the next time the studio opens (say, while the user goes to get Pro). */
  fun saveDraft(context: Context, config: WidgetConfig) {
    prefs(context).edit().putString(LAST_DESIGN, configJson(config)).apply()
  }

  /** A design waiting for the home screen to add its widget (see [WidgetPinnedReceiver]). */
  fun savePending(context: Context, token: String, config: WidgetConfig) {
    val json = configJson(config)
    prefs(context).edit().putString(PENDING_PREFIX + token, json).putString(LAST_DESIGN, json).apply()
  }

  /** Gives a newly added widget the design that was waiting for it. False if there was none. */
  fun adoptPending(context: Context, token: String, appWidgetId: Int): Boolean {
    val json = prefs(context).getString(PENDING_PREFIX + token, null) ?: return false
    prefs(context).edit().putString(CONFIG_PREFIX + appWidgetId, json).remove(PENDING_PREFIX + token).apply()
    return true
  }

  fun forget(context: Context, appWidgetIds: IntArray) {
    prefs(context).edit().apply { appWidgetIds.forEach { remove(CONFIG_PREFIX + it) } }.apply()
    removeUnusedPhotos(context)
  }

  /** Deletes photos no widget, waiting design or last design uses any more. */
  fun removeUnusedPhotos(context: Context, keep: String? = null) {
    val used = prefs(context).all.values.filterIsInstance<String>().mapNotNull { json ->
      runCatching { JSONObject(json).optJSONObject("style")?.stringOrNull("photo") }.getOrNull()
    }.toSet() + listOfNotNull(keep)
    photoFolder(context).listFiles()?.forEach { file -> if (file.absolutePath !in used) file.delete() }
  }

  private fun configJson(config: WidgetConfig): String {
    val style = config.style
    return JSONObject()
      .put("keys", JSONArray(config.keys))
      .put("theme", config.theme.id)
      .put(
        "style",
        JSONObject()
          .put("template", style.template.id)
          .put("colour", style.colour.id)
          .put("sticker", style.sticker.id)
          .put("font", style.font.id)
          .put("photo", style.photo ?: JSONObject.NULL),
      )
      .toString()
  }

  private fun parseConfig(json: String): WidgetConfig? = runCatching {
    val obj = JSONObject(json)
    val style = obj.optJSONObject("style")
    val template = Template.of(style?.optString("template")) ?: Template.TEAROFF
    WidgetConfig(
      keys = obj.optJSONArray("keys")?.strings().orEmpty(),
      // Widgets set up before the studio matched the phone; that still works, read once per redraw.
      theme = WidgetTheme.of(obj.optString("theme")),
      style = WidgetStyle(
        template = template,
        colour = StudioColour.of(style?.optString("colour")) ?: template.colour,
        sticker = Sticker.of(style?.optString("sticker")) ?: Sticker.NONE,
        font = StudioFont.of(style?.optString("font")) ?: StudioFont.AUTO,
        photo = style?.stringOrNull("photo")?.takeIf { File(it).isFile },
      ),
    )
  }.getOrNull()

  private fun parseSnapshot(obj: JSONObject): Snapshot? {
    if (obj.optInt("version") !in OLDEST_READABLE..SNAPSHOT_VERSION) return null
    val items = obj.optJSONArray("items") ?: return null
    return Snapshot(
      items = (0 until items.length()).mapNotNull { items.optJSONObject(it)?.let(::parseItem) },
      accent = obj.optJSONObject("accent")?.let { shades(it, ::parseAccent) },
      newLink = obj.stringOrNull("newLink"),
      pro = obj.optBoolean("pro"),
      proLink = obj.stringOrNull("proLink"),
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
      from = CivilDay.parse(obj.stringOrNull("from")),
      photo = obj.stringOrNull("photo")?.let(::localFile),
      recent = obj.optJSONArray("recent")?.strings().orEmpty().mapNotNull(CivilDay::parse),
    )
    // A since day needs its date; the other kinds show something sensible without one.
    return if (kind == ItemKind.SINCE && item.start == null) null else item
  }

  /** A file:// address in the app's storage, as a path; null for anything else. */
  private fun localFile(uri: String): String? {
    val path = if (uri.startsWith("file://")) Uri.decode(uri.removePrefix("file://")) else return null
    return path.takeIf { it.startsWith("/") }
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
  private val dayMonth = SimpleDateFormat(DateFormat.getBestDateTimePattern(locale, "dMMM"), locale)
  private val month = SimpleDateFormat("LLLL", locale)

  override fun count(n: Long): String = counts.format(n)

  override fun shortDate(day: Long): String = short.format(noon(day))

  override fun fullDate(day: Long): String = full.format(noon(day))

  override fun dayMonth(day: Long): String = dayMonth.format(noon(day))

  override fun monthName(day: Long): String = month.format(noon(day))

  /** Noon, so no time-zone shift can move it to another day. */
  private fun noon(day: Long): Date {
    val (year, month, dayOfMonth) = CivilDay.parts(day)
    return GregorianCalendar(year, month - 1, dayOfMonth, 12, 0).time
  }
}
