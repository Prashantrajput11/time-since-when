package expo.modules.dayswidgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.widget.RemoteViews
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asComposePath
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.util.UUID

/**
 * The widget studio: choose what a widget shows and how it looks, with a live preview
 * drawn by the same code as the widget. The home screen opens it when a widget is added
 * or changed; the app opens it (Settings → Home screen widgets) to design a new one,
 * which ends by asking the home screen to add it.
 */
class WidgetConfigActivity : ComponentActivity() {
  private var appWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID
  private val pro = mutableStateOf(false)

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    appWidgetId = intent?.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
      ?: AppWidgetManager.INVALID_APPWIDGET_ID
    val newSize = intent?.getStringExtra(EXTRA_NEW)?.let(WidgetSize::of)
    val creating = appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID && newSize != null
    val size: WidgetSize
    if (creating) {
      size = newSize!!
    } else {
      // "Cancelled" until saved: the home screen then drops a widget that was being added.
      setResult(RESULT_CANCELED, resultIntent())
      // Only for widgets of ours (this screen is exported, so anything could open it).
      size = WidgetSize.ofWidget(this, appWidgetId) ?: return finish()
    }

    val snapshot = WidgetStore.snapshot(this)
    val today = CivilDay.today()
    val words = AndroidWords()
    val views = snapshot?.let { sortedViews(it, today, words) }.orEmpty()
    val last = WidgetStore.lastDesign(this)
    val item = intent?.getStringExtra(EXTRA_ITEM)
    val initial = when {
      !creating && WidgetStore.hasConfig(this, appWidgetId) -> WidgetStore.config(this, appWidgetId)
      // A new widget starts from the last design's look, showing the item it was opened for.
      else -> (last ?: WidgetConfig()).copy(keys = listOfNotNull(item?.takeIf { key -> views.any { it.item.key == key } }))
    }
    pro.value = snapshot?.pro == true

    setContent {
      MaterialTheme(colorScheme = darkColorScheme(primary = Studio.accent, background = Studio.background, surface = Studio.surface)) {
        StudioScreen(
          size = size,
          creating = creating,
          views = views,
          hasSnapshot = snapshot != null,
          initial = initial,
          pro = pro.value,
          today = today,
          words = words,
          onSave = { config -> save(size, config, creating) },
          onClose = ::close,
          onGetPro = { config -> getPro(config, snapshot?.proLink) },
          onOpenApp = ::openApp,
        )
      }
    }
  }

  override fun onResume() {
    super.onResume()
    // Back from buying Pro in the app: the app has sent a new snapshot.
    pro.value = WidgetStore.snapshot(this)?.pro == true
  }

  private fun resultIntent() = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)

  /** Saves the design; returns false when the home screen can't add a widget for the app (the caller explains). */
  private fun save(size: WidgetSize, config: WidgetConfig, creating: Boolean): Boolean {
    val context = applicationContext
    if (!creating) {
      WidgetStore.saveConfig(this, appWidgetId, config)
      WidgetStore.removeUnusedPhotos(context)
      val id = appWidgetId
      WidgetUpdater.launch {
        WidgetUpdater.refresh(context, size, id)
        NewDayAlarm.schedule(context)
      }
      setResult(RESULT_OK, resultIntent())
      finish()
      return true
    }
    val token = UUID.randomUUID().toString()
    WidgetStore.savePending(this, token, config)
    WidgetStore.removeUnusedPhotos(context)
    val manager = AppWidgetManager.getInstance(this)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !manager.isRequestPinAppWidgetSupported) return false
    val callback = PendingIntent.getBroadcast(
      this,
      token.hashCode(),
      Intent(this, WidgetPinnedReceiver::class.java).putExtra(WidgetPinnedReceiver.EXTRA_TOKEN, token),
      PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0),
    )
    // The dialog shows the design just made, when the home screen takes a picture.
    val extras = runCatching { pinPreview(context, size, config) }.getOrNull()?.let { bitmap ->
      val views = RemoteViews(packageName, size.previewLayout()).apply { setImageViewBitmap(R.id.days_widgets_preview_image, bitmap) }
      Bundle().apply { putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW, views) }
    }
    val component = size.component(this)
    val asked = runCatching { manager.requestPinAppWidget(component, extras, callback) }
      .recoverCatching { if (extras != null) manager.requestPinAppWidget(component, null, callback) else throw it }
      .getOrDefault(false)
    if (asked) finish()
    return asked
  }

  private fun close() {
    WidgetStore.removeUnusedPhotos(applicationContext)
    finish()
  }

  /** Keeps the design for when the studio opens next, and shows Days Tracker Pro in the app. */
  private fun getPro(config: WidgetConfig, link: String?) {
    WidgetStore.saveDraft(this, config)
    val intent = link?.let { Intent(Intent.ACTION_VIEW, Uri.parse(it)).setPackage(packageName) }
      ?: packageManager.getLaunchIntentForPackage(packageName)
      ?: return
    startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  private fun openApp() {
    packageManager.getLaunchIntentForPackage(packageName)?.let(::startActivity)
    finish()
  }

  private fun WidgetSize.previewLayout() = when (this) {
    WidgetSize.SMALL -> R.layout.days_widgets_preview_small
    WidgetSize.MEDIUM -> R.layout.days_widgets_preview_medium
    WidgetSize.LARGE -> R.layout.days_widgets_preview_large
  }

  companion object {
    private const val ACTION_EDIT = "expo.modules.dayswidgets.EDIT_WIDGET"
    private const val ACTION_NEW = "expo.modules.dayswidgets.NEW_WIDGET"
    private const val EXTRA_NEW = "expo.modules.dayswidgets.NEW"
    private const val EXTRA_ITEM = "expo.modules.dayswidgets.ITEM"

    /** Opens this screen for one placed widget. */
    internal fun intent(context: Context, appWidgetId: Int): Intent =
      Intent(context, WidgetConfigActivity::class.java)
        .setAction(ACTION_EDIT)
        // Unique per widget, so each widget's tap opens its own settings.
        .setData(Uri.parse("dayswidgets://widget/$appWidgetId"))
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    /** Opens this screen to design a new widget of [size], showing [itemKey] if given. */
    internal fun newIntent(context: Context, size: WidgetSize, itemKey: String?): Intent =
      Intent(context, WidgetConfigActivity::class.java)
        .setAction(ACTION_NEW)
        .putExtra(EXTRA_NEW, size.id)
        .putExtra(EXTRA_ITEM, itemKey)
  }
}

/** The home screen has added a widget the studio asked for: give it the design that was waiting. */
class WidgetPinnedReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
    val token = intent.getStringExtra(EXTRA_TOKEN) ?: return
    if (id == AppWidgetManager.INVALID_APPWIDGET_ID) return
    val size = WidgetSize.ofWidget(context, id) ?: return
    WidgetStore.adoptPending(context, token, id)
    val app = context.applicationContext
    val pending = goAsync()
    WidgetUpdater.launch {
      WidgetUpdater.refresh(app, size, id)
      NewDayAlarm.schedule(app)
    }.invokeOnCompletion { pending.finish() }
  }

  companion object {
    const val EXTRA_TOKEN = "expo.modules.dayswidgets.TOKEN"
  }
}

/** The studio's colours and type (the canvas: espresso with the terracotta accent). */
private object Studio {
  val background = Color(0xFF181411)
  val surface = Color(0xFF231E1A)
  val stage = Color(0xFF2F2823)
  val line = Color(0xFF3A322C)
  val text = Color(0xFFF4EDE3)
  val secondary = Color(0xFFB3A89C)
  val accent = Color(0xFFEC9F7F)
  val onAccent = Color(0xFF181411)
  val chip = Color(0xFF3B2720)

  val sans = FontFamily(
    Font(R.font.days_widgets_dm_sans_regular, FontWeight.Normal),
    Font(R.font.days_widgets_dm_sans_medium, FontWeight.Medium),
    Font(R.font.days_widgets_dm_sans_semibold, FontWeight.SemiBold),
    Font(R.font.days_widgets_dm_sans_bold, FontWeight.Bold),
  )
  val titles = FontFamily(Font(R.font.days_widgets_bricolage_title, FontWeight.Bold))

  fun family(font: StudioFont): FontFamily = when (font) {
    StudioFont.AUTO -> sans
    StudioFont.CONDENSED -> FontFamily(Font(R.font.days_widgets_bricolage_condensed, FontWeight.Bold))
    StudioFont.SERIF -> FontFamily(Font(R.font.days_widgets_instrument_serif))
    StudioFont.HANDWRITTEN -> FontFamily(Font(R.font.days_widgets_caveat, FontWeight.Bold))
    StudioFont.MONO -> FontFamily(Font(R.font.days_widgets_jetbrains_mono, FontWeight.Bold))
  }

  fun style(size: Int, weight: FontWeight = FontWeight.Normal, colour: Color = text, family: FontFamily = sans) =
    TextStyle(fontFamily = family, fontSize = size.sp, fontWeight = weight, color = colour)
}

private enum class Tab { TEMPLATES, STYLE }

/** A sample to preview with before there's anything in the app. */
private fun sampleView(today: Long, words: Words): ItemView =
  describe(WidgetItem("sample", ItemKind.COUNTDOWN, "Goa trip", dates = listOf(today + 30), from = today - 22, link = null), today, words)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun StudioScreen(
  size: WidgetSize,
  creating: Boolean,
  views: List<ItemView>,
  hasSnapshot: Boolean,
  initial: WidgetConfig,
  pro: Boolean,
  today: Long,
  words: Words,
  onSave: (WidgetConfig) -> Boolean,
  onClose: () -> Unit,
  onGetPro: (WidgetConfig) -> Unit,
  onOpenApp: () -> Unit,
) {
  val keysThere = remember(views) { views.map { it.item.key }.toSet() }
  var keys by remember { mutableStateOf(initial.keys.filter(keysThere::contains).take(size.max)) }
  // The journey has no templates: keep a design carried over from a poster from asking for Pro.
  var style by remember { mutableStateOf(if (size == WidgetSize.MEDIUM) initial.style.copy(template = Template.TEAROFF) else initial.style) }
  var theme by remember { mutableStateOf(if (initial.theme == WidgetTheme.DARK) WidgetTheme.DARK else WidgetTheme.LIGHT) }
  var tab by remember { mutableStateOf(if (size == WidgetSize.SMALL) Tab.TEMPLATES else Tab.STYLE) }
  var group by remember { mutableStateOf<TemplateGroup?>(null) }
  var picking by remember { mutableStateOf(false) }
  var cantPin by remember { mutableStateOf(false) }
  val context = LocalContext.current
  val scope = rememberCoroutineScope()

  val sample = remember(today) { sampleView(today, words) }
  val shown = views.firstOrNull { it.item.key == keys.firstOrNull() } ?: views.firstOrNull() ?: sample
  val config = WidgetConfig(keys = keys, theme = theme, style = style)

  val photoPicker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
    if (uri != null) {
      scope.launch {
        val path = withContext(Dispatchers.IO) { importPhoto(context, uri) }
        if (path != null) style = style.copy(photo = path)
      }
    }
  }

  val needsPro = size != WidgetSize.LARGE && style.needsPro && !pro
  val proName = when {
    style.template.pro && size == WidgetSize.SMALL -> style.template.label
    style.font.pro -> "the ${style.font.label} font"
    else -> "the ${style.sticker.label.lowercase()} " + if (size == WidgetSize.MEDIUM) "traveller" else "sticker"
  }
  val cta = when {
    needsPro -> "Get Pro to use $proName"
    creating -> "Add to home screen"
    else -> "Save"
  }
  val designName = when (size) {
    WidgetSize.SMALL -> style.template.label
    WidgetSize.MEDIUM -> "Journey"
    WidgetSize.LARGE -> "Coming up"
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(Studio.background)
      .windowInsetsPadding(WindowInsets.safeDrawing),
  ) {
    // Top bar
    Box(modifier = Modifier.fillMaxWidth().height(56.dp).padding(horizontal = 8.dp)) {
      Box(
        modifier = Modifier
          .size(44.dp)
          .clip(CircleShape)
          .clickable(onClickLabel = "Close", role = Role.Button, onClick = onClose)
          .semantics { contentDescription = "Close" }
          .align(Alignment.CenterStart),
        contentAlignment = Alignment.Center,
      ) {
        Canvas(Modifier.size(18.dp)) {
          val stroke = 2.dp.toPx()
          val side = this.size.width
          drawLine(Studio.text, center.copy(x = 0f, y = 0f), center.copy(x = side, y = side), stroke, StrokeCap.Round)
          drawLine(Studio.text, center.copy(x = side, y = 0f), center.copy(x = 0f, y = side), stroke, StrokeCap.Round)
        }
      }
      Text(
        if (creating) "New widget" else "Edit widget",
        style = Studio.style(16, FontWeight.SemiBold),
        modifier = Modifier.align(Alignment.Center).semantics { heading() },
      )
    }

    // What it shows
    ItemChooser(size, views, hasSnapshot, keys, onOpen = { picking = true }, onOpenApp = onOpenApp)

    // The preview
    BoxWithConstraints(
      modifier = Modifier
        .padding(horizontal = 16.dp)
        .fillMaxWidth()
        .height(232.dp)
        .clip(RoundedCornerShape(28.dp))
        .background(Studio.stage),
    ) {
      DotGrid()
      // Only while it still needs Pro: once owned, the design is simply yours.
      if (needsPro) {
        Text(
          "PRO",
          style = Studio.style(11, FontWeight.Bold, Studio.accent).copy(letterSpacing = 0.08.em),
          modifier = Modifier.align(Alignment.TopEnd).padding(14.dp).clip(CircleShape).background(Studio.chip).padding(horizontal = 9.dp, vertical = 4.dp),
        )
      }
      val wide = (maxWidth - 48.dp).coerceAtMost(340.dp)
      val (pw, ph) = when (size) {
        WidgetSize.SMALL -> 176.dp to 176.dp
        WidgetSize.MEDIUM -> wide to 80.dp
        WidgetSize.LARGE -> wide to 176.dp
      }
      Column(modifier = Modifier.align(Alignment.Center), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(modifier = Modifier.shadow(18.dp, RoundedCornerShape(24.dp), ambientColor = Color.Black, spotColor = Color.Black)) {
          when (size) {
            WidgetSize.LARGE -> ListPreview(views, keys, theme == WidgetTheme.DARK, today, words, pw, ph)
            else -> DesignPreview(size, shown, style, today, words, pw, ph)
          }
        }
        Text("$designName · resize it on the home screen", style = Studio.style(12, colour = Studio.secondary))
      }
    }

    // Templates | Style
    if (size == WidgetSize.SMALL) {
      Row(
        modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 14.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Studio.stage).padding(4.dp).selectableGroup(),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
      ) {
        TabButton("Templates", tab == Tab.TEMPLATES, Modifier.weight(1f)) { tab = Tab.TEMPLATES }
        TabButton("Style", tab == Tab.STYLE, Modifier.weight(1f)) { tab = Tab.STYLE }
      }
    }

    Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
      when {
        size == WidgetSize.SMALL && tab == Tab.TEMPLATES -> TemplateGrid(shown, style, group, today, words, onGroup = { group = it }) { template ->
          style = style.copy(template = template, colour = template.colour)
        }
        size == WidgetSize.LARGE -> ListStyle(theme) { theme = it }
        else -> StyleTab(size, style, shown, onStyle = { style = it }, onPickPhoto = {
          photoPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
        })
      }
    }

    // The button
    Box(modifier = Modifier.fillMaxWidth().background(Studio.background)) {
      Box(Modifier.fillMaxWidth().height(1.dp).background(Studio.line))
      Box(
        modifier = Modifier
          .padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 20.dp)
          .fillMaxWidth()
          .height(52.dp)
          .clip(RoundedCornerShape(16.dp))
          .background(Studio.accent)
          .clickable(role = Role.Button) {
            if (needsPro) onGetPro(config) else if (!onSave(config)) cantPin = true
          },
        contentAlignment = Alignment.Center,
      ) {
        Text(cta, style = Studio.style(15, FontWeight.Bold, Studio.onAccent), maxLines = 1, overflow = TextOverflow.Ellipsis)
      }
    }
  }

  if (picking) {
    ModalBottomSheet(
      onDismissRequest = { picking = false },
      sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
      containerColor = Studio.surface,
    ) {
      ItemSheet(size, views, keys, onKeys = { keys = it }, onDone = { picking = false })
    }
  }

  if (cantPin) {
    AlertDialog(
      onDismissRequest = { cantPin = false },
      confirmButton = { TextButton(onClick = { cantPin = false; onClose() }) { Text("OK", color = Studio.accent) } },
      title = { Text("Add it from your home screen", style = Studio.style(18, FontWeight.SemiBold, family = Studio.titles)) },
      text = {
        Text(
          "Your home screen doesn't let apps add widgets. Touch and hold an empty spot on it, tap Widgets, and find Days Tracker. The design you made is waiting there.",
          style = Studio.style(14, colour = Studio.secondary),
        )
      },
      containerColor = Studio.surface,
    )
  }
}

/** The stage's dotted backdrop. */
@Composable
private fun DotGrid() {
  Canvas(Modifier.fillMaxSize()) {
    val step = 18.dp.toPx()
    val dot = Color(0x14FFFFFF)
    var y = step / 2f
    while (y < size.height) {
      var x = step / 2f
      while (x < size.width) {
        drawCircle(dot, 1.2.dp.toPx(), center.copy(x = x, y = y))
        x += step
      }
      y += step
    }
  }
}

/** Draws a widget design in Compose with the widget's own drawing code. */
@Composable
private fun Drawn(width: Dp, height: Dp, radius: Float, draw: android.graphics.Canvas.(Float, Float) -> Unit) {
  val w = width.value
  val h = height.value
  // Compose rounds the corners: a hardware canvas ignores the pictures' own corner cut.
  Canvas(Modifier.size(width, height).clip(RoundedCornerShape(radius.dp))) {
    drawIntoCanvas { canvas ->
      val native = canvas.nativeCanvas
      native.save()
      native.scale(density, density)
      native.draw(w, h)
      native.restore()
    }
  }
}

@Composable
private fun DesignPreview(size: WidgetSize, view: ItemView, style: WidgetStyle, today: Long, words: Words, width: Dp, height: Dp) {
  val context = LocalContext.current
  val scene = remember(view, style) { sceneFor(context, view, style, today, words, 700) }
  Drawn(width, height, 24f) { w, h -> drawSingle(this, size, scene, w, h) }
}

@Composable
private fun ListPreview(views: List<ItemView>, keys: List<String>, dark: Boolean, today: Long, words: Words, width: Dp, height: Dp) {
  val context = LocalContext.current
  val fonts = StudioFonts.get(context)
  val list = if (keys.isEmpty()) views else keys.mapNotNull { key -> views.firstOrNull { it.item.key == key } }
  val chosen = list.ifEmpty { listOf(sampleView(today, words)) }
  val rows = chosen.take(ListLayout.rows(height.value)).map { poster(it, Template.TEAROFF, today, words) to itemColour(it.item, dark, StudioColour.CORAL.argb) }
  Drawn(width, height, 24f) { w, h -> ListArt.draw(this, fonts, rows, dark, if (keys.isEmpty()) "Coming up" else "Your days", w, h) }
}

@Composable
private fun TabButton(label: String, selected: Boolean, modifier: Modifier, onClick: () -> Unit) {
  Box(
    modifier = modifier
      .height(40.dp)
      .clip(RoundedCornerShape(12.dp))
      .background(if (selected) Studio.background else Color.Transparent)
      .selectable(selected = selected, role = Role.Tab, onClick = onClick),
    contentAlignment = Alignment.Center,
  ) {
    Text(label, style = Studio.style(14, FontWeight.SemiBold, if (selected) Studio.text else Studio.secondary))
  }
}

@Composable
private fun ItemChooser(size: WidgetSize, views: List<ItemView>, hasSnapshot: Boolean, keys: List<String>, onOpen: () -> Unit, onOpenApp: () -> Unit) {
  val label = when {
    views.isEmpty() -> if (hasSnapshot) "Add a day in the app first" else "Open Days Tracker first"
    keys.isEmpty() -> if (size == WidgetSize.LARGE) "What's coming up" else "What's next, automatically"
    size == WidgetSize.LARGE -> "${keys.size} you picked"
    else -> views.firstOrNull { it.item.key == keys.first() }?.item?.title ?: "What's next, automatically"
  }
  Row(
    modifier = Modifier
      .padding(start = 16.dp, end = 16.dp, bottom = 12.dp)
      .fillMaxWidth()
      .clip(RoundedCornerShape(16.dp))
      .background(Studio.surface)
      .clickable(role = Role.Button, onClickLabel = "Choose what it shows") { if (views.isEmpty()) onOpenApp() else onOpen() }
      .heightIn(min = 52.dp)
      .padding(horizontal = 14.dp, vertical = 8.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Column(modifier = Modifier.weight(1f)) {
      Text("Shows", style = Studio.style(12, FontWeight.SemiBold, Studio.secondary))
      Text(label, style = Studio.style(15, FontWeight.SemiBold), maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
    Text(if (views.isEmpty()) "Open" else "Change", style = Studio.style(13, FontWeight.SemiBold, Studio.accent))
  }
}

@Composable
private fun ItemSheet(size: WidgetSize, views: List<ItemView>, keys: List<String>, onKeys: (List<String>) -> Unit, onDone: () -> Unit) {
  val many = size.max > 1
  LazyColumn(
    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 24.dp),
    verticalArrangement = Arrangement.spacedBy(6.dp),
    modifier = Modifier.navigationBarsPadding(),
  ) {
    item {
      Text(
        if (many) "What should it list?" else "What should it show?",
        style = Studio.style(22, FontWeight.Bold, family = Studio.titles),
        modifier = Modifier.padding(bottom = 10.dp).semantics { heading() },
      )
    }
    item {
      SheetRow(
        title = "Automatically",
        caption = if (many) "Favourites first, then what's coming up soonest, like Home." else "The first of your days on Home: favourites, then what's next.",
        chosen = keys.isEmpty(),
        mark = null,
      ) {
        onKeys(emptyList())
        if (!many) onDone()
      }
    }
    items(views, key = { it.item.key }) { view ->
      val key = view.item.key
      val position = keys.indexOf(key)
      val caption = listOfNotNull(view.item.kind.label, view.item.category, "${view.value} ${view.unit}".trim()).joinToString(" · ")
      SheetRow(view.item.title, caption, position >= 0, if (many && position >= 0) "${position + 1}" else null) {
        if (!many) {
          onKeys(listOf(key))
          onDone()
        } else {
          onKeys(if (position >= 0) keys - key else (keys + key).take(size.max))
        }
      }
    }
    if (many) {
      item {
        Box(
          modifier = Modifier.padding(top = 10.dp).fillMaxWidth().height(48.dp).clip(RoundedCornerShape(14.dp)).background(Studio.accent).clickable(role = Role.Button, onClick = onDone),
          contentAlignment = Alignment.Center,
        ) {
          Text("Done", style = Studio.style(15, FontWeight.Bold, Studio.onAccent))
        }
      }
    }
  }
}

@Composable
private fun SheetRow(title: String, caption: String, chosen: Boolean, mark: String?, onClick: () -> Unit) {
  Row(
    modifier = Modifier
      .fillMaxWidth()
      .clip(RoundedCornerShape(14.dp))
      .background(if (chosen) Studio.chip else Color.Transparent)
      .selectable(selected = chosen, onClick = onClick)
      .heightIn(min = 56.dp)
      .padding(horizontal = 14.dp, vertical = 8.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Column(modifier = Modifier.weight(1f)) {
      Text(title, style = Studio.style(15, FontWeight.SemiBold), maxLines = 2, overflow = TextOverflow.Ellipsis)
      Text(caption, style = Studio.style(12, colour = Studio.secondary), maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
    if (mark != null) Text(mark, style = Studio.style(17, FontWeight.Bold, Studio.accent, Studio.titles))
    else if (chosen) Check()
  }
}

@Composable
private fun Check() {
  Canvas(Modifier.size(20.dp)) {
    val path = svgPath("M5 12.5 L10 17 L19 7").asComposePath()
    scale(size.width / 24f, size.height / 24f, pivot = center.copy(x = 0f, y = 0f)) {
      drawPath(path, Studio.accent, style = Stroke(width = 2.4f, cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
  }
}

@Composable
private fun TemplateGrid(view: ItemView, style: WidgetStyle, group: TemplateGroup?, today: Long, words: Words, onGroup: (TemplateGroup?) -> Unit, onPick: (Template) -> Unit) {
  val templates = Template.entries.filter { group == null || it.group == group }
  LazyVerticalGrid(
    columns = GridCells.Fixed(2),
    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 16.dp),
    horizontalArrangement = Arrangement.spacedBy(14.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp),
  ) {
    item(span = { GridItemSpan(maxLineSpan) }) {
      LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        item { GroupChip("All", group == null) { onGroup(null) } }
        items(TemplateGroup.entries.toList()) { g -> GroupChip(g.label, group == g) { onGroup(g) } }
      }
    }
    items(templates, key = { it.id }) { template ->
      val chosen = style.template == template
      Column(
        modifier = Modifier.selectable(selected = chosen, role = Role.RadioButton) { onPick(template) }.semantics { contentDescription = template.label + if (template.pro) ", Pro" else "" },
        verticalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        BoxWithConstraints(
          modifier = Modifier
            .fillMaxWidth()
            .aspectRatio(1f)
            .border(2.dp, if (chosen) Studio.accent else Color.Transparent, RoundedCornerShape(27.dp))
            .padding(4.dp),
        ) {
          val side = maxWidth
          val tileStyle = WidgetStyle(template = template, colour = template.colour, photo = style.photo)
          DesignPreview(WidgetSize.SMALL, view, tileStyle, today, words, side, side)
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
          Text(template.label, style = Studio.style(13, FontWeight.SemiBold), modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
          if (template.pro) ProChip()
        }
      }
    }
  }
}

@Composable
private fun ProChip() {
  Text(
    "PRO",
    style = Studio.style(10, FontWeight.Bold, Studio.accent).copy(letterSpacing = 0.08.em),
    modifier = Modifier.clip(CircleShape).background(Studio.chip).padding(horizontal = 7.dp, vertical = 3.dp),
  )
}

@Composable
private fun GroupChip(label: String, selected: Boolean, onClick: () -> Unit) {
  Box(
    modifier = Modifier
      .height(36.dp)
      .clip(CircleShape)
      .background(if (selected) Studio.accent else Color.Transparent)
      .border(1.dp, if (selected) Studio.accent else Studio.line, CircleShape)
      .selectable(selected = selected, role = Role.Tab, onClick = onClick)
      .padding(horizontal = 14.dp),
    contentAlignment = Alignment.Center,
  ) {
    Text(label, style = Studio.style(13, FontWeight.SemiBold, if (selected) Studio.onAccent else Studio.text))
  }
}

@Composable
private fun SectionLabel(text: String, pro: Boolean = false) {
  Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    Text(text, style = Studio.style(13, FontWeight.SemiBold, Studio.secondary), modifier = Modifier.semantics { heading() })
    if (pro) ProChip()
  }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun StyleTab(size: WidgetSize, style: WidgetStyle, view: ItemView, onStyle: (WidgetStyle) -> Unit, onPickPhoto: () -> Unit) {
  Column(
    modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 16.dp),
    verticalArrangement = Arrangement.spacedBy(22.dp),
  ) {
    // Colour
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
      SectionLabel("Colour")
      if (size == WidgetSize.SMALL && !style.template.paintsColour) {
        Text("${style.template.label} keeps its own colours: this one goes to the sticker.", style = Studio.style(12, colour = Studio.secondary))
      }
      val swatches = StudioColour.entries.chunked(5)
      Column(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.selectableGroup()) {
        swatches.forEach { row ->
          Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
            row.forEach { swatch ->
              val chosen = style.colour == swatch
              Box(
                modifier = Modifier
                  .size(54.dp)
                  .border(2.dp, if (chosen) Studio.text else Color.Transparent, CircleShape)
                  .padding(5.dp)
                  .clip(CircleShape)
                  .background(Color(swatch.argb))
                  .selectable(selected = chosen, role = Role.RadioButton) { onStyle(style.copy(colour = swatch)) }
                  .semantics { contentDescription = swatch.label },
              )
            }
          }
        }
      }
    }

    // Photo
    if (size == WidgetSize.SMALL) {
      Row(
        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Studio.surface).padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Photo", style = Studio.style(14, FontWeight.SemiBold))
            ProChip()
          }
          val caption = when {
            style.photo != null -> "Yours, on Full photo and Polaroid"
            view.item.photo != null -> "For Full photo and Polaroid. Now: the countdown's cover"
            else -> "For Full photo and Polaroid"
          }
          Text(caption, style = Studio.style(12, colour = Studio.secondary))
        }
        if (style.photo != null) {
          Text(
            "Remove",
            style = Studio.style(13, FontWeight.SemiBold, Studio.secondary),
            modifier = Modifier.clip(CircleShape).clickable(role = Role.Button) { onStyle(style.copy(photo = null)) }.padding(horizontal = 8.dp, vertical = 10.dp),
          )
        }
        Box(
          modifier = Modifier.height(40.dp).clip(CircleShape).background(Studio.chip).clickable(role = Role.Button, onClick = onPickPhoto).padding(horizontal = 16.dp),
          contentAlignment = Alignment.Center,
        ) {
          Text(if (style.photo == null) "Choose photo" else "Change", style = Studio.style(13, FontWeight.SemiBold, Studio.accent))
        }
      }
    }

    // Sticker (the traveller, on the journey)
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
      SectionLabel(if (size == WidgetSize.MEDIUM) "Traveller" else "Sticker", pro = true)
      Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.selectableGroup()) {
        // The journey always has a traveller: the plane stands in for none.
        val journey = size == WidgetSize.MEDIUM
        val stickers = if (journey) Sticker.entries.filter { it != Sticker.NONE } else Sticker.entries
        val current = if (journey && style.sticker == Sticker.NONE) Sticker.PLANE else style.sticker
        stickers.forEach { sticker ->
          val chosen = current == sticker
          val label = sticker.label
          Box(
            modifier = Modifier
              .size(48.dp)
              .clip(RoundedCornerShape(14.dp))
              .background(if (chosen) Studio.chip else Studio.surface)
              .border(1.5.dp, if (chosen) Studio.accent else Color.Transparent, RoundedCornerShape(14.dp))
              // On the journey the plane is the traveller by default, so choosing it keeps none (and free).
              .selectable(selected = chosen, role = Role.RadioButton) { onStyle(style.copy(sticker = if (journey && sticker == Sticker.PLANE) Sticker.NONE else sticker)) }
              .semantics { contentDescription = label },
            contentAlignment = Alignment.Center,
          ) {
            StickerIcon(sticker.path ?: NONE_ICON)
          }
        }
      }
    }

    // Font
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
      SectionLabel("Font", pro = true)
      FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.selectableGroup()) {
        StudioFont.entries.forEach { font ->
          val chosen = style.font == font
          val fontSize = when (font) {
            StudioFont.SERIF -> 17
            StudioFont.HANDWRITTEN -> 18
            StudioFont.MONO -> 13
            else -> 14
          }
          Box(
            modifier = Modifier
              .height(40.dp)
              .clip(RoundedCornerShape(12.dp))
              .background(if (chosen) Studio.chip else Color.Transparent)
              .border(1.dp, if (chosen) Studio.accent else Studio.line, RoundedCornerShape(12.dp))
              .selectable(selected = chosen, role = Role.RadioButton) { onStyle(style.copy(font = font)) }
              .padding(horizontal = 14.dp),
            contentAlignment = Alignment.Center,
          ) {
            Text(font.label, style = Studio.style(fontSize, FontWeight.SemiBold, family = Studio.family(font)))
          }
        }
      }
    }
  }
}

private const val NONE_ICON = "M5 5 L19 19 M12 3 A9 9 0 1 0 12.01 3"

@Composable
private fun StickerIcon(d: String) {
  Canvas(Modifier.size(24.dp)) {
    val path = svgPath(d).asComposePath()
    val k = size.width / 24f
    scale(k, k, pivot = center.copy(x = 0f, y = 0f)) {
      drawPath(path, Studio.text, style = Stroke(width = 1.8f, cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
  }
}

@Composable
private fun ListStyle(theme: WidgetTheme, onTheme: (WidgetTheme) -> Unit) {
  Column(
    modifier = Modifier.fillMaxSize().padding(start = 16.dp, end = 16.dp, top = 18.dp),
    verticalArrangement = Arrangement.spacedBy(10.dp),
  ) {
    SectionLabel("Paper")
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.selectableGroup()) {
      listOf(WidgetTheme.LIGHT to "Cream", WidgetTheme.DARK to "Espresso").forEach { (option, label) ->
        val chosen = theme == option
        Box(
          modifier = Modifier
            .height(40.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(if (chosen) Studio.chip else Color.Transparent)
            .border(1.dp, if (chosen) Studio.accent else Studio.line, RoundedCornerShape(12.dp))
            .selectable(selected = chosen, role = Role.RadioButton) { onTheme(option) }
            .padding(horizontal = 16.dp),
          contentAlignment = Alignment.Center,
        ) {
          Text(label, style = Studio.style(14, FontWeight.SemiBold))
        }
      }
    }
    Text("Each row takes its day's colour. Make the widget taller to list more.", style = Studio.style(12, colour = Studio.secondary))
  }
}

/** Copies a picked photo into the app's storage, at most 1280 px on its longer side. Null if it can't be read. */
private fun importPhoto(context: Context, uri: Uri): String? = runCatching {
  val maxSide = 1280
  val bitmap: Bitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
    ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { decoder, info, _ ->
      val side = maxOf(info.size.width, info.size.height)
      if (side > maxSide) {
        val k = maxSide.toFloat() / side
        decoder.setTargetSize(maxOf(1, (info.size.width * k).toInt()), maxOf(1, (info.size.height * k).toInt()))
      }
      decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
    }
  } else {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxSide) sample *= 2
    context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) }
      ?: return null
  }
  val file = File(WidgetStore.photoFolder(context), "${UUID.randomUUID()}.jpg")
  file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 88, it) }
  file.absolutePath
}.getOrNull()
