package org.btlas.app

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import org.btlas.app.spec.NativeSmartAlarmSpec

class SmartAlarmModule(private val ctx: ReactApplicationContext) : NativeSmartAlarmSpec(ctx) {
  private val main = Handler(Looper.getMainLooper())
  private var tone: Ringtone? = null

  override fun getStatus(promise: Promise) {
    val out = Arguments.createMap()
    out.putBoolean("notifications", ctx.getSystemService(NotificationManager::class.java).areNotificationsEnabled())
    out.putBoolean("exact", AlarmStore.canBeExact(ctx))
    out.putBoolean("battery", ctx.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(ctx.packageName))
    out.putBoolean("volume", ctx.getSystemService(AudioManager::class.java).getStreamVolume(AudioManager.STREAM_ALARM) > 0)
    out.putString("lastDelivered", AlarmStore.lastDelivered(ctx))
    promise.resolve(out)
  }

  override fun schedule(id: String, atMs: Double, stage: Double, title: String, body: String, promise: Promise) {
    val allowed = ctx.getSystemService(NotificationManager::class.java).areNotificationsEnabled()
    if (allowed) AlarmStore.schedule(ctx, id, atMs.toLong(), stage.toInt(), title, body)
    promise.resolve(allowed)
  }

  override fun cancelAll() = AlarmStore.cancelAll(ctx)

  override fun ring(stage: Double) {
    main.post {
      stopNow()
      val s = stage.toInt()
      val type = if (s >= 3) RingtoneManager.TYPE_ALARM else RingtoneManager.TYPE_NOTIFICATION
      tone = RingtoneManager.getRingtone(ctx, RingtoneManager.getDefaultUri(type))?.apply {
        audioAttributes = AudioAttributes.Builder().setUsage(if (s >= 3) AudioAttributes.USAGE_ALARM else AudioAttributes.USAGE_NOTIFICATION).build()
        play()
      }
      if (s >= 3) vibrate()
      main.postDelayed({ stopNow() }, if (s >= 4) 30_000L else 6_000L)
    }
  }

  override fun stopRing() { main.post { stopNow() } }

  private fun stopNow() {
    main.removeCallbacksAndMessages(null)
    tone?.stop()
    tone = null
    vibrator().cancel()
  }

  @Suppress("DEPRECATION")
  private fun vibrator() = ctx.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator

  @Suppress("DEPRECATION")
  private fun vibrate() {
    val p = longArrayOf(0, 500, 300, 500)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) vibrator().vibrate(VibrationEffect.createWaveform(p, -1)) else vibrator().vibrate(p, -1)
  }

  override fun openSettings(kind: String) {
    val pkg = Uri.parse("package:${ctx.packageName}")
    val i = when {
      kind == "exact" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkg)
      kind == "battery" -> Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
      kind == "notifications" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)
      else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg)
    }.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    runCatching { ctx.startActivity(i) }.onFailure {
      ctx.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }

  override fun startTracking(url: String, token: String, title: String, body: String, promise: Promise) = promise.resolve(TripLocationService.start(ctx, url, token, title, body))
  override fun stopTracking() = TripLocationService.stop(ctx)
  override fun trackingStatus(promise: Promise) {
    val l = TripLocationService.last
    val out = Arguments.createMap()
    out.putBoolean("running", TripLocationService.running)
    out.putInt("queued", TripLocationService.queued)
    out.putInt("sent", TripLocationService.sent)
    out.putDouble("lat", l?.latitude ?: 0.0)
    out.putDouble("lon", l?.longitude ?: 0.0)
    out.putDouble("accuracy", l?.accuracy?.toDouble() ?: 0.0)
    out.putDouble("at", l?.time?.toDouble() ?: 0.0)
    out.putDouble("sentAt", TripLocationService.sentAt.toDouble())
    out.putString("error", TripLocationService.error)
    promise.resolve(out)
  }
  override fun saveSession(text: String, promise: Promise) = promise.resolve(SessionStore.save(ctx, text))
  override fun loadSession(promise: Promise) = promise.resolve(SessionStore.load(ctx))

  override fun invalidate() { main.post { stopNow() }; super.invalidate() }
}

class SmartAlarmPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
    if (name == NativeSmartAlarmSpec.NAME) SmartAlarmModule(reactContext) else null

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    mapOf(NativeSmartAlarmSpec.NAME to ReactModuleInfo(NativeSmartAlarmSpec.NAME, NativeSmartAlarmSpec.NAME, false, false, false, true))
  }
}
