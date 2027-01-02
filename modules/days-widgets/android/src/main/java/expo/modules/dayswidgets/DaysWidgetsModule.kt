package expo.modules.dayswidgets

import android.appwidget.AppWidgetManager
import android.content.Context
import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The app's side: src/services/widgets/index.ts. */
class DaysWidgetsModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("DaysWidgets")

    /** Stores what the widgets show (src/features/widgets/widget-snapshot.ts) and redraws them. */
    AsyncFunction("setSnapshot") { json: String ->
      val context = context
      WidgetStore.saveSnapshot(context, json)
      WidgetUpdater.launch { WidgetUpdater.refreshAll(context) }
      Unit
    }

    /** How many of each size are on the home screen. */
    Function("getPlacedWidgets") {
      WidgetSize.entries.associate { it.id to WidgetUpdater.placedCount(context, it) }
    }

    /** Whether the home screen can add a widget when the app asks (Android 8+, and up to the launcher). */
    Function("canPinWidgets") {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported
    }

    /** Opens the widget studio to design a new widget of [size], showing [itemKey] ('event:<id>') if given. */
    Function("openStudio") { size: String, itemKey: String? ->
      val widgetSize = WidgetSize.of(size) ?: return@Function false
      val activity = appContext.currentActivity
      val intent = WidgetConfigActivity.newIntent(activity ?: context, widgetSize, itemKey)
      // From the app's screen it opens over the app, so Back returns there.
      if (activity != null) activity.startActivity(intent) else context.startActivity(intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK))
      true
    }

    /** Asks the home screen to add a widget. True if it showed its prompt. */
    AsyncFunction("pinWidget") { size: String ->
      val widgetSize = WidgetSize.of(size) ?: return@AsyncFunction false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@AsyncFunction false
      val manager = AppWidgetManager.getInstance(context)
      manager.isRequestPinAppWidgetSupported && manager.requestPinAppWidget(widgetSize.component(context), null, null)
    }
  }
}
