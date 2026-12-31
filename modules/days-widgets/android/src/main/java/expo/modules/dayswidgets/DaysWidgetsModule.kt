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

    /**
     * Asks the home screen to add a widget, with the settings chosen in the app (a widget's
     * settings JSON, as WidgetStore writes them) or none. True if it showed its prompt.
     */
    AsyncFunction("pinWidget") { size: String, config: String? ->
      val widgetSize = WidgetSize.of(size) ?: return@AsyncFunction false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@AsyncFunction false
      val context = context
      val manager = AppWidgetManager.getInstance(context)
      if (!manager.isRequestPinAppWidgetSupported) return@AsyncFunction false
      if (config != null) WidgetStore.savePending(context, widgetSize, WidgetStore.parseConfig(config)) else WidgetStore.clearPending(context, widgetSize)
      manager.requestPinAppWidget(widgetSize.component(context), null, WidgetPinnedReceiver.callback(context, widgetSize))
    }

    /** A widget drawn by the widgets' own code, for the app's Widget Studio. */
    View(WidgetPreviewView::class) {
      Prop("size") { view: WidgetPreviewView, size: String -> view.size = WidgetSize.of(size) ?: WidgetSize.SMALL }
      Prop("config") { view: WidgetPreviewView, config: String -> view.config = WidgetStore.parseConfig(config) }
      OnViewDidUpdateProps { view: WidgetPreviewView -> view.update() }
    }
  }
}
