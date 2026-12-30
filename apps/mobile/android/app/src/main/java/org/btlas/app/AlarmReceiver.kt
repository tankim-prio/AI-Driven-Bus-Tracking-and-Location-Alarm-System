package org.btlas.app

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) {
    val id = i.getStringExtra("id") ?: return
    val nm = c.getSystemService(NotificationManager::class.java)
    if (i.action == AlarmStore.STOP) { nm.cancel(id.hashCode()); return }
    val a = JSONObject(i.getStringExtra("json") ?: return)
    val stage = a.getInt("stage")
    AlarmStore.forget(c, id)
    if (!nm.areNotificationsEnabled()) return

    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val open = PendingIntent.getActivity(c, id.hashCode(), Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags)
    val stop = PendingIntent.getBroadcast(c, id.hashCode() + 1, Intent(c, AlarmReceiver::class.java).setAction(AlarmStore.STOP).putExtra("id", id), flags)
    val channel = AlarmStore.channel(c, stage)
    @Suppress("DEPRECATION")
    val b = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(c, channel) else Notification.Builder(c).setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL)
    b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(a.getString("title"))
      .setContentText(a.getString("body"))
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setContentIntent(open)
      .addAction(Notification.Action.Builder(null, "বন্ধ / Stop", stop).build())
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) b.setTimeoutAfter(60_000)
    val n = b.build()
    // Stage 4 repeats until it is stopped or one minute passes.
    if (stage >= 4) n.flags = n.flags or Notification.FLAG_INSISTENT
    nm.notify(id.hashCode(), n)
    AlarmStore.delivered(c)
  }
}
