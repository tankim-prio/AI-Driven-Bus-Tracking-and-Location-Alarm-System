package org.btlas.app

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Saves alarms so that they survive a restart, and hands them to the system alarm clock. */
object AlarmStore {
  private const val PREFS = "smart_alarm"
  const val FIRE = "org.btlas.app.FIRE"
  const val STOP = "org.btlas.app.STOP"

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
  private fun saved(c: Context): Map<String, String> =
    prefs(c).all.filterKeys { it.startsWith("a:") }.mapNotNull { (k, v) -> (v as? String)?.let { k.substring(2) to it } }.toMap()

  private fun pending(c: Context, id: String, json: String?): PendingIntent {
    val i = Intent(c, AlarmReceiver::class.java).setAction(FIRE).putExtra("id", id)
    if (json != null) i.putExtra("json", json)
    return PendingIntent.getBroadcast(c, id.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  fun canBeExact(c: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S || c.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

  fun schedule(c: Context, id: String, atMs: Long, stage: Int, title: String, body: String) {
    val json = JSONObject().put("at", atMs).put("stage", stage).put("title", title).put("body", body).toString()
    prefs(c).edit().putString("a:$id", json).apply()
    arm(c, id, atMs, json)
  }

  private fun arm(c: Context, id: String, atMs: Long, json: String) {
    val am = c.getSystemService(AlarmManager::class.java)
    val p = pending(c, id, json)
    // Without the user's permission the system may deliver late. The app shows this on the alarm test screen.
    if (canBeExact(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, p)
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, p)
  }

  /** Expired alarms are dropped, never rung late after a restart. */
  fun restore(c: Context) {
    for ((id, json) in saved(c)) {
      val at = JSONObject(json).getLong("at")
      if (at > System.currentTimeMillis()) arm(c, id, at, json) else forget(c, id)
    }
  }

  fun forget(c: Context, id: String) = prefs(c).edit().remove("a:$id").apply()

  fun cancelAll(c: Context) {
    val am = c.getSystemService(AlarmManager::class.java)
    for (id in saved(c).keys) { am.cancel(pending(c, id, null)); forget(c, id) }
    // Rings already showing are stopped too. The trip-location notice is left alone.
    for (id in (1..5).flatMap { listOf("pickup$it", "dest$it") } + "test") c.getSystemService(NotificationManager::class.java).cancel(id.hashCode())
  }

  fun delivered(c: Context) {
    prefs(c).edit().putString("last", SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date())).apply()
  }
  fun lastDelivered(c: Context): String = prefs(c).getString("last", "") ?: ""

  fun channel(c: Context, stage: Int): String {
    val loud = stage >= 3
    val id = if (loud) "bus_alarm" else "bus_reminder"
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val ch = NotificationChannel(id, if (loud) "Bus alarm" else "Bus reminder", if (loud) NotificationManager.IMPORTANCE_HIGH else NotificationManager.IMPORTANCE_DEFAULT)
      if (loud) {
        ch.setSound(
          RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
          AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
        )
        ch.enableVibration(true)
        ch.vibrationPattern = longArrayOf(0, 500, 300, 500)
      }
      c.getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
    }
    return id
  }
}

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) {
    if (i.action == Intent.ACTION_BOOT_COMPLETED || i.action == Intent.ACTION_MY_PACKAGE_REPLACED) AlarmStore.restore(c)
  }
}
