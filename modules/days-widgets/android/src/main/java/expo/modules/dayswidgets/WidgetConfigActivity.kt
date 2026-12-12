package expo.modules.dayswidgets

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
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
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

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
    val initial = WidgetStore.config(this, appWidgetId)
    val accent = snapshot?.accent ?: Paper.accent

    setContent {
      ConfigTheme(accent) {
        ConfigScreen(
          size = size,
          views = views,
          hasSnapshot = snapshot != null,
          initial = initial,
          onSave = { config -> save(size, config) },
          onCancel = ::finish,
          onOpenApp = ::openApp,
        )
      }
    }
  }

  private fun resultIntent() = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)

  private fun save(size: WidgetSize, config: WidgetConfig) {
    WidgetStore.saveConfig(this, appWidgetId, config)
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
  onSave: (WidgetConfig) -> Unit,
  onCancel: () -> Unit,
  onOpenApp: () -> Unit,
) {
  val keys = views.map { it.item.key }
  var automatic by rememberSaveable { mutableStateOf(initial.isAutomatic || views.isEmpty()) }
  // Picks that are still there, in the order they were picked.
  var chosen by rememberSaveable { mutableStateOf(initial.keys.filter(keys::contains).take(size.max)) }
  var theme by rememberSaveable { mutableStateOf(initial.theme) }
  var background by rememberSaveable { mutableStateOf(initial.background) }
  var layout by rememberSaveable { mutableStateOf(initial.layout) }
  val canSave = automatic || chosen.isNotEmpty()
  val colours = MaterialTheme.colorScheme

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
          OptionGroup(
            label = "Background",
            options = listOf(WidgetBackground.PAPER to "Paper", WidgetBackground.COLOUR to "Colour", WidgetBackground.CLEAR to "See-through"),
            value = background,
            onChange = { background = it },
          )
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
        onClick = { onSave(WidgetConfig(keys = if (automatic) emptyList() else chosen, theme = theme, background = background, layout = layout)) },
        enabled = canSave,
        modifier = Modifier.heightIn(min = 48.dp),
      ) {
        Text("Save")
      }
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
