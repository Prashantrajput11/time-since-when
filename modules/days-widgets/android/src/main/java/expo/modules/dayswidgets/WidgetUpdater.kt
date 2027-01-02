package expo.modules.dayswidgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.state.updateAppWidgetState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.util.Calendar

/**
 * The three widgets in the picker, and how many items each can show. The ids date from
 * when they were sizes: small is now the poster, medium the journey bar, large the list.
 */
internal enum class WidgetSize(val id: String, val max: Int) {
  SMALL("small", 1),
  MEDIUM("medium", 1),
  LARGE("large", 8);

  fun component(context: Context) = ComponentName(context, receiverClass())

  fun widget(): GlanceAppWidget = when (this) {
    SMALL -> SmallDaysWidget()
    MEDIUM -> MediumDaysWidget()
    LARGE -> LargeDaysWidget()
  }

  private fun receiverClass(): Class<*> = when (this) {
    SMALL -> SmallWidgetReceiver::class.java
    MEDIUM -> MediumWidgetReceiver::class.java
    LARGE -> LargeWidgetReceiver::class.java
  }

  companion object {
    fun of(id: String) = entries.firstOrNull { it.id == id }

    /** Which of ours a placed widget is; null if it isn't one of ours. */
    fun ofWidget(context: Context, appWidgetId: Int): WidgetSize? {
      val provider = AppWidgetManager.getInstance(context).getAppWidgetInfo(appWidgetId)?.provider ?: return null
      return entries.firstOrNull { it.component(context) == provider }
    }
  }
}

/**
 * Redraws placed widgets. Each redraw bumps a revision in the widget's Glance state,
 * so a widget that is still on screen recomposes and reads the snapshot and the date again.
 */
internal object WidgetUpdater {
  val REVISION = longPreferencesKey("revision")

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
  private val mutex = Mutex()

  /** Runs [block] in the background, one at a time. */
  fun launch(block: suspend () -> Unit) = scope.launch {
    mutex.withLock { runCatching { block() } }
  }

  fun placedCount(context: Context, size: WidgetSize): Int =
    AppWidgetManager.getInstance(context).getAppWidgetIds(size.component(context)).size

  /** Every placed widget; also keeps the new-day alarm set while any are placed. */
  suspend fun refreshAll(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    var placed = 0
    for (size in WidgetSize.entries) {
      val ids = manager.getAppWidgetIds(size.component(context))
      placed += ids.size
      ids.forEach { refresh(context, size, it) }
    }
    if (placed > 0) NewDayAlarm.schedule(context) else NewDayAlarm.cancel(context)
  }

  suspend fun refresh(context: Context, size: WidgetSize, appWidgetId: Int) {
    val glanceId = GlanceAppWidgetManager(context).getGlanceIdBy(appWidgetId)
    updateAppWidgetState(context, glanceId) { it[REVISION] = (it[REVISION] ?: 0L) + 1 }
    size.widget().update(context, glanceId)
  }
}

/**
 * Wakes the widgets just after midnight so their counts move on without the app.
 * Inexact on purpose (no alarm permission): it arrives within minutes, or when the
 * phone next wakes if it is asleep, which is when someone can see the widget anyway.
 */
internal object NewDayAlarm {
  const val ACTION = "expo.modules.dayswidgets.NEW_DAY"
  private const val WINDOW_MS = 10 * 60 * 1000L

  fun schedule(context: Context) {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return
    val midnight = Calendar.getInstance().apply {
      add(Calendar.DAY_OF_YEAR, 1)
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 5)
      set(Calendar.MILLISECOND, 0)
    }
    alarms.setWindow(AlarmManager.RTC, midnight.timeInMillis, WINDOW_MS, pendingIntent(context))
  }

  fun cancel(context: Context) {
    context.getSystemService(AlarmManager::class.java)?.cancel(pendingIntent(context))
  }

  private fun pendingIntent(context: Context): PendingIntent =
    PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, WidgetClockReceiver::class.java).setAction(ACTION),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
}

/** A new day, a clock or time-zone change, a restart or an app update: redraw everything. */
class WidgetClockReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      NewDayAlarm.ACTION,
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED,
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED -> Unit
      else -> return
    }
    val appContext = context.applicationContext
    val pending = goAsync()
    WidgetUpdater.launch { WidgetUpdater.refreshAll(appContext) }.invokeOnCompletion { pending.finish() }
  }
}
