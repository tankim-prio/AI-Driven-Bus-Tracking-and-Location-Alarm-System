package org.btlas.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Sends the bus position while a trip is running. The driver starts it, a notification stays visible, and it stops
 * when the trip ends. Points wait in a file while there is no network. The token works for this one trip only.
 */
class TripLocationService : Service(), LocationListener {
  companion object {
    private const val PREFS = "trip_location"
    private const val INTERVAL_MS = 5000L
    private const val NOTE = 4207
    @Volatile var running = false
    @Volatile var queued = 0
    @Volatile var sent = 0
    @Volatile var last: Location? = null
    @Volatile var sentAt = 0L
    @Volatile var error = ""

    fun allowed(c: Context) = c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED

    /** Plain http is accepted only for a test server on the same private network. */
    fun okAddress(url: String): Boolean {
      val u = runCatching { URI(url) }.getOrNull() ?: return false
      val h = u.host ?: return false
      if (u.scheme == "https") return true
      return u.scheme == "http" && (h == "localhost" || Regex("""^(127|10)\.\d+\.\d+\.\d+$|^192\.168\.\d+\.\d+$|^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$""").matches(h))
    }

    fun start(c: Context, url: String, token: String, title: String, body: String): String {
      if (!allowed(c)) return "no_permission"
      if (!okAddress(url)) return "bad_address"
      if (!c.getSystemService(LocationManager::class.java).isProviderEnabled(LocationManager.GPS_PROVIDER)) return "location_off"
      val p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      if (p.getString("url", "") != url) { File(c.filesDir, "points.jsonl").delete(); sent = 0; sentAt = 0; last = null }
      p.edit().putString("url", url).putString("token", token).putString("title", title).putString("body", body).apply()
      return runCatching {
        val i = Intent(c, TripLocationService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) c.startForegroundService(i) else c.startService(i)
        "ok"
      }.getOrDefault("failed")
    }

    fun stop(c: Context) {
      c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
      c.stopService(Intent(c, TripLocationService::class.java))
    }
  }

  private val net = Executors.newSingleThreadExecutor()
  private val busy = AtomicBoolean(false)
  private val points = ArrayDeque<String>()
  private lateinit var file: File
  private var url = ""
  private var token = ""
  private var seq = 0L
  private val awake by lazy { getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "btlas:send").apply { setReferenceCounted(false) } }

  override fun onBind(i: Intent?): IBinder? = null

  @SuppressLint("MissingPermission")
  override fun onStartCommand(i: Intent?, flags: Int, startId: Int): Int {
    val p = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    url = p.getString("url", "") ?: ""
    token = p.getString("token", "") ?: ""
    val ok = runCatching { show(p.getString("title", "") ?: "", p.getString("body", "") ?: "") }.isSuccess
    if (!ok || url.isEmpty() || !allowed(this)) { stopSelf(); return START_NOT_STICKY }
    if (!running) {
      running = true
      error = ""
      file = File(filesDir, "points.jsonl")
      synchronized(points) { points.clear(); if (file.exists()) points.addAll(file.readLines().filter { it.isNotBlank() }); queued = points.size }
      seq = System.currentTimeMillis() / 1000
      getSystemService(LocationManager::class.java).requestLocationUpdates(LocationManager.GPS_PROVIDER, INTERVAL_MS, 0f, this, Looper.getMainLooper())
    }
    return START_STICKY
  }

  private fun show(title: String, body: String) {
    @Suppress("DEPRECATION")
    val b = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel("trip_location", "Trip location", NotificationManager.IMPORTANCE_LOW))
      Notification.Builder(this, "trip_location")
    } else Notification.Builder(this)
    val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)
    val n = b.setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle(title).setContentText(body).setOngoing(true).setContentIntent(open).build()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(NOTE, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION) else startForeground(NOTE, n)
  }

  override fun onLocationChanged(l: Location) {
    last = l
    val f = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
    val o = JSONObject().put("event_id", UUID.randomUUID().toString()).put("seq", seq++).put("lat", l.latitude).put("lon", l.longitude)
      .put("accuracy", if (l.hasAccuracy()) l.accuracy.toDouble().coerceAtMost(5000.0) else 5000.0).put("interval_s", INTERVAL_MS / 1000).put("recorded_at", f.format(Date(l.time)))
    if (l.hasSpeed()) o.put("speed", (l.speed * 3.6).coerceIn(0.0, 300.0))
    if (l.hasBearing()) o.put("heading", l.bearing.toDouble().coerceIn(0.0, 360.0))
    synchronized(points) {
      points.addLast(o.toString())
      // Twelve hours at one point every five seconds; the server refuses older points anyway.
      while (points.size > 8640) points.removeFirst()
      queued = points.size
      file.appendText(o.toString() + "\n")
    }
    if (busy.compareAndSet(false, true)) {
      // Keeps the processor on only while a batch is being sent, never longer than 25 seconds.
      awake.acquire(25_000)
      net.execute { try { send() } finally { busy.set(false); if (awake.isHeld) awake.release() } }
    }
  }

  private fun send() {
    while (true) {
      val batch = synchronized(points) { points.take(100) }
      if (batch.isEmpty()) return
      val code = runCatching { post(batch) }.getOrElse { error = "no_network"; return }
      when {
        code in 200..299 -> { error = ""; sent += batch.size; sentAt = System.currentTimeMillis(); drop(batch.size) }
        code == 422 -> { error = "refused"; drop(batch.size) }
        code == 401 || code == 403 || code == 404 || code == 409 -> { error = "trip_closed"; stopSelf(); return }
        else -> { error = "server_$code"; return }
      }
    }
  }

  private fun drop(n: Int) = synchronized(points) {
    repeat(minOf(n, points.size)) { points.removeFirst() }
    queued = points.size
    file.writeText(points.joinToString("") { it + "\n" })
  }

  private fun post(batch: List<String>): Int {
    val c = URL(url).openConnection() as HttpURLConnection
    try {
      c.requestMethod = "POST"
      c.connectTimeout = 10_000
      c.readTimeout = 10_000
      c.instanceFollowRedirects = false
      c.doOutput = true
      c.setRequestProperty("Content-Type", "application/json")
      c.setRequestProperty("X-Trip-Token", token)
      val a = JSONArray()
      batch.forEach { a.put(JSONObject(it)) }
      c.outputStream.use { it.write(JSONObject().put("fixes", a).toString().toByteArray()) }
      return c.responseCode
    } finally { c.disconnect() }
  }

  @Deprecated("Needed on Android 9 and older") override fun onStatusChanged(p: String?, s: Int, e: Bundle?) {}
  override fun onProviderEnabled(p: String) { error = "" }
  override fun onProviderDisabled(p: String) { error = "location_off" }

  override fun onDestroy() {
    getSystemService(LocationManager::class.java).removeUpdates(this)
    net.shutdown()
    running = false
    super.onDestroy()
  }
}
