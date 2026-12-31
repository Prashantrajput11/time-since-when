package expo.modules.dayswidgets

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView

/**
 * Chooses what one widget shows and how it looks. The home screen opens it when a
 * widget is added or changed; a widget opens it too when an item it showed is gone.
 */
class WidgetConfigActivity : ComponentActivity() {
  private var appWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    appWidgetId = intent?.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
      ?: AppWidgetManager.INVALID_APPWIDGET_ID
    // "Cancelled" until saved: the home screen then drops a widget that was being added.
    setResult(RESULT_CANCELED, resultIntent())
    // Only for widgets of ours (this screen is exported, so anything could open it).
    val size = WidgetSize.ofWidget(this, appWidgetId) ?: return finish()

    val snapshot = WidgetStore.snapshot(this)
    val views = snapshot?.let { sortedViews(it, CivilDay.today(), AndroidWords()) }.orEmpty()
    // A widget being added starts with the design chosen in the app (Add to home screen), or the default.
    val initial =
      if (WidgetStore.hasConfig(this, appWidgetId)) {
        WidgetStore.config(this, appWidgetId)
      } else {
        WidgetStore.pending(this, size) ?: WidgetConfig(style = WidgetStyle.DEFAULT_NEW)
      }
    val accent = snapshot?.accent ?: Paper.accent
    val access = snapshot?.access ?: WidgetAccess.NONE

    setContent {
      ConfigTheme(accent) {
        ConfigScreen(
          size = size,
          views = views,
          hasSnapshot = snapshot != null,
          initial = initial,
          pro = hasPro(access, System.currentTimeMillis()),
          proOffered = access.offered,
          onSave = { config -> save(size, config) },
          onCancel = ::finish,
          onOpenApp = ::openApp,
          onGetPro = { openLink(snapshot?.proLink) },
        )
      }
    }
  }

  private fun resultIntent() = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)

  private fun save(size: WidgetSize, config: WidgetConfig) {
    WidgetStore.saveConfig(this, appWidgetId, config)
    WidgetStore.clearPending(this, size)
    val context = applicationContext
    val id = appWidgetId
    WidgetUpdater.launch {
      WidgetUpdater.refresh(context, size, id)
      NewDayAlarm.schedule(context)
    }
    setResult(RESULT_OK, resultIntent())
    finish()
  }

  private fun openApp() {
    packageManager.getLaunchIntentForPackage(packageName)?.let(::startActivity)
    finish()
  }

  /** Days Tracker Pro in the app. A widget that was being added isn't kept: it can be added again after. */
  private fun openLink(link: String?) {
    if (link == null) return openApp()
    runCatching {
      startActivity(
        Intent(Intent.ACTION_VIEW, Uri.parse(link))
          .setPackage(packageName)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP),
      )
    }
      .onFailure { return openApp() }
    finish()
  }

  companion object {
    private const val ACTION_EDIT = "expo.modules.dayswidgets.EDIT_WIDGET"

    /** Opens this screen for one placed widget. */
    internal fun intent(context: Context, appWidgetId: Int): Intent =
      Intent(context, WidgetConfigActivity::class.java)
        .setAction(ACTION_EDIT)
        // Unique per widget, so each widget's tap opens its own settings.
        .setData(Uri.parse("dayswidgets://widget/$appWidgetId"))
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
  }
}

@Composable
private fun ConfigTheme(accent: Shades<AccentColours>, content: @Composable () -> Unit) {
  val dark = isSystemInDarkTheme()
  val paper = if (dark) Paper.dark else Paper.light
  val tone = if (dark) accent.dark else accent.light
  val colours =
    (if (dark) darkColorScheme() else lightColorScheme()).copy(
      primary = Color(tone.strong),
      onPrimary = Color(tone.onStrong),
      secondaryContainer = Color(tone.tint),
      onSecondaryContainer = Color(paper.text),
      background = Color(paper.paper),
      onBackground = Color(paper.text),
      surface = Color(paper.surface),
      onSurface = Color(paper.text),
      onSurfaceVariant = Color(paper.secondary),
      outline = Color(paper.secondary),
      outlineVariant = Color(paper.border),
    )
  MaterialTheme(colorScheme = colours, content = content)
}

private val serif = FontFamily.Serif

private val sizeLines = mapOf(
  WidgetSize.SMALL to "This widget shows one item.",
  WidgetSize.MEDIUM to "This widget shows up to three items.",
  WidgetSize.LARGE to "This widget shows a list of up to eight.",
)

@Composable
private fun ConfigScreen(
  size: WidgetSize,
  views: List<ItemView>,
  hasSnapshot: Boolean,
  initial: WidgetConfig,
  pro: Boolean,
  proOffered: Boolean,
  onSave: (WidgetConfig) -> Unit,
  onCancel: () -> Unit,
  onOpenApp: () -> Unit,
  onGetPro: () -> Unit,
) {
  val keys = views.map { it.item.key }
  var automatic by rememberSaveable { mutableStateOf(initial.isAutomatic || views.isEmpty()) }
  // Picks that are still there, in the order they were picked.
  var chosen by rememberSaveable { mutableStateOf(initial.keys.filter(keys::contains).take(size.max)) }
  var theme by rememberSaveable { mutableStateOf(initial.theme) }
  var background by rememberSaveable { mutableStateOf(initial.background) }
  var layout by rememberSaveable { mutableStateOf(initial.layout) }
  var style by rememberSaveable { mutableStateOf(initial.style) }
  val locked = style.isPro && !pro
  val canSave = (automatic || chosen.isNotEmpty()) && !locked
  val colours = MaterialTheme.colorScheme
  val config = WidgetConfig(keys = if (automatic) emptyList() else chosen, theme = theme, background = background, layout = layout, style = style)
  // New designs first, the original look last; Pro ones only once Pro is on sale (and whatever this widget already has).
  val designs = (WidgetStyle.offered(proOffered) + style).distinct().sortedBy { it == WidgetStyle.LEGACY }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(colours.background)
      .windowInsetsPadding(WindowInsets.safeDrawing),
  ) {
    LazyColumn(
      modifier = Modifier.weight(1f),
      contentPadding = PaddingValues(horizontal = 20.dp, vertical = 24.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      item {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
          Text("WIDGET", style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Medium, letterSpacing = 1.sp), color = colours.onSurfaceVariant)
          Text(
            "What should it show?",
            modifier = Modifier.semantics { heading() },
            style = TextStyle(fontFamily = serif, fontSize = 30.sp, fontWeight = FontWeight.Medium, lineHeight = 36.sp),
            color = colours.onBackground,
          )
          Text(sizeLines.getValue(size), style = TextStyle(fontSize = 15.sp), color = colours.onSurfaceVariant)
        }
      }

      item { Preview(size, config, scale = 1f) }

      item { SectionTitle("Design") }
      item {
        LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp), contentPadding = PaddingValues(vertical = 4.dp)) {
          items(designs, key = { it.id }) { design ->
            DesignCard(
              design = design,
              size = size,
              config = config.copy(style = design),
              selected = design == style,
              locked = design.isPro && !pro,
              onClick = { style = design },
            )
          }
        }
      }
      item {
        Text(
          "${style.label}: ${style.description}",
          style = TextStyle(fontSize = 14.sp),
          color = colours.onSurfaceVariant,
        )
      }
      if (locked) {
        item {
          Card {
            Text("Part of Days Tracker Pro", style = TextStyle(fontFamily = serif, fontSize = 18.sp, fontWeight = FontWeight.Medium))
            Text(
              "You can look at ${style.label} here. To use it, get Pro in the app, then come back and choose it again.",
              style = TextStyle(fontSize = 14.sp),
              color = colours.onSurfaceVariant,
            )
            OutlinedButton(onClick = onGetPro) { Text("Get Pro") }
          }
        }
      }

      if (views.isEmpty()) {
        item {
          Card {
            Text(
              if (hasSnapshot) "Nothing to choose yet" else "Open Days Tracker first",
              style = TextStyle(fontFamily = serif, fontSize = 18.sp, fontWeight = FontWeight.Medium),
            )
            Text(
              if (hasSnapshot) {
                "Add a countdown, since day or activity in the app. This widget will show it."
              } else {
                "The widget shows what you keep in the app. Open it once, then come back."
              },
              style = TextStyle(fontSize = 14.sp),
              color = colours.onSurfaceVariant,
            )
            OutlinedButton(onClick = onOpenApp) { Text("Open Days Tracker") }
          }
        }
      } else {
        item { SectionTitle("Show") }
        item {
          Card(modifier = Modifier.selectableGroup()) {
            ChoiceRow(
              title = "Automatically",
              caption = "Favourites first, then what's coming up soonest, like Home.",
              selected = automatic,
              onClick = { automatic = true },
            )
            HorizontalDivider(color = colours.outlineVariant)
            ChoiceRow(
              title = if (size.max == 1) "One I choose" else "Ones I choose",
              caption = if (size.max == 1) "Pick it below." else "Pick up to ${size.max}, in the order you want them.",
              selected = !automatic,
              onClick = { automatic = false },
            )
          }
        }
        if (!automatic) {
          item {
            SectionTitle(if (size.max == 1) "Your days" else "Your days · ${chosen.size} of ${size.max}")
          }
          items(views, key = { it.item.key }) { view ->
            val key = view.item.key
            val position = chosen.indexOf(key)
            ItemRow(
              view = view,
              single = size.max == 1,
              position = position,
              enabled = position >= 0 || chosen.size < size.max || size.max == 1,
              onToggle = {
                chosen = when {
                  size.max == 1 -> listOf(key)
                  position >= 0 -> chosen - key
                  else -> chosen + key
                }
              },
            )
          }
        }
      }

      item { SectionTitle("Look") }
      item {
        Card {
          OptionGroup(
            label = "Theme",
            options = listOf(WidgetTheme.SYSTEM to "Match phone", WidgetTheme.LIGHT to "Light", WidgetTheme.DARK to "Dark"),
            value = theme,
            onChange = { theme = it },
          )
          // Designs with their own body ignore it on the small widget, where they fill it.
          if (style.usesBackground || size != WidgetSize.SMALL) {
            OptionGroup(
              label = "Background",
              options = listOf(WidgetBackground.PAPER to "Paper", WidgetBackground.COLOUR to "Colour", WidgetBackground.CLEAR to "See-through"),
              value = background,
              onChange = { background = it },
            )
          }
          OptionGroup(
            label = "Layout",
            options = listOf(WidgetLayout.DETAILED to "Detailed", WidgetLayout.COMPACT to "Compact"),
            value = layout,
            onChange = { layout = it },
          )
        }
      }
    }

    HorizontalDivider(color = colours.outlineVariant)
    Row(
      modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 12.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      TextButton(onClick = onCancel, modifier = Modifier.heightIn(min = 48.dp)) { Text("Cancel") }
      Spacer(Modifier.weight(1f))
      Button(
        onClick = { onSave(config) },
        enabled = canSave,
        modifier = Modifier.heightIn(min = 48.dp),
      ) {
        Text("Save")
      }
    }
  }
}

/** A widget's size on a typical home screen, for previews. */
private fun previewSize(size: WidgetSize): Pair<Dp, Dp> =
  when (size) {
    WidgetSize.SMALL -> 150.dp to 150.dp
    WidgetSize.MEDIUM -> 300.dp to 146.dp
    WidgetSize.LARGE -> 300.dp to 300.dp
  }

/** The widget as it will look, drawn by the widget's own code at its real size, then shrunk by [scale]. */
@Composable
private fun Preview(size: WidgetSize, config: WidgetConfig, scale: Float, modifier: Modifier = Modifier) {
  val (width, height) = previewSize(size)
  Row(modifier = modifier.fillMaxWidth(), horizontalArrangement = if (scale < 1f) Arrangement.Start else Arrangement.Center) {
    Box(modifier = Modifier.size(width * scale, height * scale).clearAndSetSemantics {}) {
      AndroidView(
        factory = { WidgetPreviewHost(it) },
        update = { it.show(size, config) },
        onRelease = { it.dispose() },
        modifier = Modifier
          .wrapContentSize(Alignment.TopStart, unbounded = true)
          .requiredSize(width, height)
          .graphicsLayer {
            scaleX = scale
            scaleY = scale
            transformOrigin = TransformOrigin(0f, 0f)
          },
      )
    }
  }
}

@Composable
private fun DesignCard(design: WidgetStyle, size: WidgetSize, config: WidgetConfig, selected: Boolean, locked: Boolean, onClick: () -> Unit) {
  val colours = MaterialTheme.colorScheme
  val scale = if (size == WidgetSize.SMALL) 0.72f else 0.5f
  Column(
    modifier = Modifier
      .width(previewSize(size).first * scale + 16.dp)
      .border(
        if (selected) BorderStroke(2.dp, colours.primary) else BorderStroke(1.dp, colours.outlineVariant),
        RoundedCornerShape(20.dp),
      )
      .selectable(selected = selected, role = Role.RadioButton, onClick = onClick)
      .padding(8.dp),
    verticalArrangement = Arrangement.spacedBy(6.dp),
  ) {
    Preview(size, config, scale)
    Row(verticalAlignment = Alignment.CenterVertically) {
      Text(
        design.label,
        modifier = Modifier.weight(1f),
        style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Medium),
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
      )
      Text(
        when {
          !design.isPro -> "Free"
          locked -> "Pro"
          else -> "Pro ✓"
        },
        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Medium),
        color = if (design.isPro) colours.primary else colours.onSurfaceVariant,
      )
    }
  }
}

@Composable
private fun Card(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
  Surface(
    modifier = modifier.fillMaxWidth(),
    shape = RoundedCornerShape(24.dp),
    color = MaterialTheme.colorScheme.surface,
  ) {
    Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) { content() }
  }
}

@Composable
private fun SectionTitle(text: String) {
  Text(
    text,
    modifier = Modifier.padding(top = 12.dp).semantics { heading() },
    style = TextStyle(fontFamily = serif, fontSize = 20.sp, fontWeight = FontWeight.Medium),
    color = MaterialTheme.colorScheme.onBackground,
  )
}

@Composable
private fun ChoiceRow(title: String, caption: String, selected: Boolean, onClick: () -> Unit) {
  Row(
    modifier = Modifier
      .fillMaxWidth()
      .heightIn(min = 48.dp)
      .selectable(selected = selected, role = Role.RadioButton, onClick = onClick),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    RadioButton(selected = selected, onClick = null)
    Spacer(Modifier.width(12.dp))
    Column(modifier = Modifier.weight(1f)) {
      Text(title, style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Medium))
      Text(caption, style = TextStyle(fontSize = 13.sp), color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
  }
}

@Composable
private fun ItemRow(view: ItemView, single: Boolean, position: Int, enabled: Boolean, onToggle: () -> Unit) {
  val chosen = position >= 0
  val colours = MaterialTheme.colorScheme
  val caption = listOfNotNull(view.item.kind.label, view.item.category, "${view.value} ${view.unit}".trim()).joinToString(" · ")
  Surface(shape = RoundedCornerShape(16.dp), color = if (chosen) colours.secondaryContainer else colours.surface) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .heightIn(min = 56.dp)
        .then(
          if (single) {
            Modifier.selectable(selected = chosen, enabled = enabled, role = Role.RadioButton, onClick = onToggle)
          } else {
            Modifier.toggleable(value = chosen, enabled = enabled, role = Role.Checkbox, onValueChange = { onToggle() })
          },
        )
        .padding(horizontal = 12.dp, vertical = 8.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      if (single) RadioButton(selected = chosen, onClick = null, enabled = enabled) else Checkbox(checked = chosen, onCheckedChange = null, enabled = enabled)
      Spacer(Modifier.width(12.dp))
      Column(modifier = Modifier.weight(1f)) {
        Text(
          view.item.title,
          style = TextStyle(fontFamily = serif, fontSize = 16.sp, fontWeight = FontWeight.Medium),
          color = if (enabled) colours.onSurface else colours.onSurfaceVariant,
          maxLines = 2,
          overflow = TextOverflow.Ellipsis,
        )
        Text(caption, style = TextStyle(fontSize = 13.sp), color = colours.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
      }
      if (chosen && !single) {
        Spacer(Modifier.width(8.dp))
        Text(
          "${position + 1}",
          style = TextStyle(fontFamily = serif, fontStyle = FontStyle.Italic, fontSize = 18.sp, fontWeight = FontWeight.SemiBold),
          color = colours.primary,
        )
      }
    }
  }
}

@OptIn(ExperimentalLayoutApi::class, ExperimentalMaterial3Api::class)
@Composable
private fun <T> OptionGroup(label: String, options: List<Pair<T, String>>, value: T, onChange: (T) -> Unit) {
  Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
    Text(label.uppercase(), style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Medium, letterSpacing = 1.sp), color = MaterialTheme.colorScheme.onSurfaceVariant)
    FlowRow(modifier = Modifier.selectableGroup(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
      options.forEach { (option, text) ->
        FilterChip(
          selected = option == value,
          onClick = { onChange(option) },
          label = { Text(text) },
        )
      }
    }
  }
}
