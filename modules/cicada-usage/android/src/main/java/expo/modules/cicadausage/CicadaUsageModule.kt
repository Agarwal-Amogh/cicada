package expo.modules.cicadausage

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Process
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Reads the phone's own usage events for Cicada's screen time and sleep
// estimate. Everything stays on the phone: the events go to JavaScript, which
// turns them into one row per day. Needs usage access, which the user turns on
// in Settings (there is no runtime dialog for it).
class CicadaUsageModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("CicadaUsage")

    Function("hasPermission") {
      val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
      val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
      } else {
        @Suppress("DEPRECATION")
        ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
      }
      mode == AppOpsManager.MODE_ALLOWED
    }

    Function("openSettings") {
      val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    AsyncFunction("events") { startMs: Double, endMs: Double ->
      val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
      val events = usm.queryEvents(startMs.toLong(), endMs.toLong())
      val out = mutableListOf<Map<String, Any>>()
      val event = UsageEvents.Event()
      while (events.hasNextEvent()) {
        events.getNextEvent(event)
        val kind = when (event.eventType) {
          UsageEvents.Event.SCREEN_INTERACTIVE -> "on"
          UsageEvents.Event.SCREEN_NON_INTERACTIVE -> "off"
          UsageEvents.Event.KEYGUARD_HIDDEN -> "unlock"
          UsageEvents.Event.ACTIVITY_RESUMED -> "resume"
          UsageEvents.Event.ACTIVITY_PAUSED -> "pause"
          else -> null
        } ?: continue
        val row = mutableMapOf<String, Any>("t" to event.timeStamp.toDouble(), "kind" to kind)
        if (kind == "resume" || kind == "pause") row["pkg"] = event.packageName
        out.add(row)
      }
      out
    }
  }
}
