package expo.modules.dayswidgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Hears that the home screen added a widget the app asked for ("Add to home screen"), and
 * gives it the design chosen in the app, unless its set-up screen has already saved one.
 */
class WidgetPinnedReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != ACTION) return
    val appWidgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
    val appContext = context.applicationContext
    val size = WidgetSize.ofWidget(appContext, appWidgetId) ?: return
    val pending = WidgetStore.pending(appContext, size)
    if (pending != null && !WidgetStore.hasConfig(appContext, appWidgetId)) WidgetStore.saveConfig(appContext, appWidgetId, pending)
    WidgetStore.clearPending(appContext, size)
    val result = goAsync()
    WidgetUpdater.launch {
      WidgetUpdater.refresh(appContext, size, appWidgetId)
      NewDayAlarm.schedule(appContext)
    }.invokeOnCompletion { result.finish() }
  }

  companion object {
    private const val ACTION = "expo.modules.dayswidgets.PINNED"

    /** The callback for requestPinAppWidget. Mutable: the system adds the new widget's id to it. */
    internal fun callback(context: Context, size: WidgetSize): PendingIntent =
      PendingIntent.getBroadcast(
        context,
        size.ordinal,
        Intent(context, WidgetPinnedReceiver::class.java).setAction(ACTION),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
      )
  }
}
