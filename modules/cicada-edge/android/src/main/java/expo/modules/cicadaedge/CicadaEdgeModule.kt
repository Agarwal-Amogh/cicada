package expo.modules.cicadaedge

import android.graphics.Rect
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Keeps one short strip of the screen's right edge for Cicada, so a swipe in
// from there opens the You section fan instead of going Back. Android allows
// at most 200 dp of each edge to be kept this way; the strip is far shorter.
// Back still works from the rest of the edge and from the left edge.
class CicadaEdgeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CicadaEdge")

    // top, height and width are in dp, measured from the window's top right.
    Function("keepRightEdge") { top: Double, height: Double, width: Double ->
      setRects(top, height, width)
    }

    Function("release") {
      setRects(0.0, 0.0, 0.0)
    }
  }

  private fun setRects(top: Double, height: Double, width: Double) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread {
      val view = activity.window.decorView
      val d = view.resources.displayMetrics.density
      view.systemGestureExclusionRects =
        if (height <= 0.0) emptyList()
        else listOf(
          Rect(
            (view.width - width * d).toInt(),
            (top * d).toInt(),
            view.width,
            ((top + height) * d).toInt(),
          ),
        )
    }
  }
}
