package net.fksec.wicktime.bridge

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.lang.ref.WeakReference

/** Full-screen alarm UI over the lock screen (layout built in code – no extra resources). */
class AlarmActivity : Activity() {
  companion object {
    private var current: WeakReference<AlarmActivity>? = null
    fun finishIfShowing() {
      current?.get()?.finish()
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    current = WeakReference(this)
    if (Build.VERSION.SDK_INT >= 27) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    val d = resources.displayMetrics.density
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#0B1220"))
      setPadding((32 * d).toInt(), (32 * d).toInt(), (32 * d).toInt(), (32 * d).toInt())
    }
    val title = TextView(this).apply {
      text = intent.getStringExtra("title") ?: "Wicktime"
      setTextColor(Color.WHITE)
      textSize = 30f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
    }
    val body = TextView(this).apply {
      text = intent.getStringExtra("body") ?: ""
      setTextColor(Color.parseColor("#B3FFFFFF"))
      textSize = 17f
      gravity = Gravity.CENTER
      setPadding(0, (16 * d).toInt(), 0, (40 * d).toInt())
    }
    val stop = Button(this).apply {
      text = L10n.t(this@AlarmActivity, "stop")
      setTextColor(Color.parseColor("#0B1220"))
      textSize = 20f
      typeface = Typeface.DEFAULT_BOLD
      background = GradientDrawable().apply { setColor(Color.parseColor("#34D399")); cornerRadius = 40 * d }
      setPadding((48 * d).toInt(), (18 * d).toInt(), (48 * d).toInt(), (18 * d).toInt())
      setOnClickListener {
        startService(Intent(this@AlarmActivity, AlarmService::class.java).setAction(AlarmService.ACTION_STOP))
        finish()
      }
    }
    root.addView(title)
    root.addView(body)
    root.addView(stop)
    setContentView(root)
  }

  override fun onDestroy() {
    if (current?.get() === this) current = null
    super.onDestroy()
  }
}
