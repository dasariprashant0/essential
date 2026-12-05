package com.prashantdasari.munshi.alarms

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.ServiceCompat

/**
 * Plays a Ring alarm on the alarm stream (USAGE_ALARM), so it is heard with the ringer on silent, looping
 * until Stop, Done or five minutes. Runs as a foreground service so OEM task killers leave it alone.
 */
class RingService : Service() {
  private var player: MediaPlayer? = null
  private var vibrator: Vibrator? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var current: Alarm? = null
  private val handler = Handler(Looper.getMainLooper())
  private val timeout = Runnable { onTimeout() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      val code = intent.getIntExtra(AlarmReceiver.EXTRA_CODE, Int.MIN_VALUE)
      val itemId = intent.getStringExtra(EXTRA_ITEM)
      val matches = when {
        itemId != null -> itemId == current?.itemId
        else -> code == Int.MIN_VALUE || code == current?.requestCode
      }
      if (matches) stopRinging()
      // Started only to stop and nothing was ringing: don't linger as a started service.
      if (current == null) stopSelf()
      return START_NOT_STICKY
    }
    val alarm = intent?.let(::alarmFrom) ?: run {
      stopSelf()
      return START_NOT_STICKY
    }
    // A newer alarm replaces one already ringing; the older one stays in the shade.
    current?.let { stopSound() }
    current = alarm
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED
    } else 0
    try {
      ServiceCompat.startForeground(this, alarm.requestCode, Notifications.buildRing(this, alarm, silent = true), type)
    } catch (e: Exception) {
      // Refused (OEM or OS policy): the insistent alarm-channel notification still rings through silent mode.
      Notifications.notify(this, alarm.requestCode, Notifications.buildRing(this, alarm, silent = false))
      current = null
      stopSelf()
      return START_NOT_STICKY
    }
    acquireWakeLock()
    startSound()
    handler.removeCallbacks(timeout)
    handler.postDelayed(timeout, RING_MS)
    return START_NOT_STICKY
  }

  private fun startSound() {
    try {
      player = MediaPlayer().apply {
        setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build(),
        )
        setDataSource(this@RingService, Notifications.alarmSoundUri(this@RingService))
        isLooping = true
        prepare()
        start()
      }
    } catch (_: Exception) {
      player?.release()
      player = null
    }
    vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      getSystemService(VibratorManager::class.java).defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
    val pattern = longArrayOf(0, 800, 600)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      vibrator?.vibrate(VibrationEffect.createWaveform(pattern, 0))
    } else {
      @Suppress("DEPRECATION")
      vibrator?.vibrate(pattern, 0)
    }
  }

  private fun stopSound() {
    player?.run {
      try {
        stop()
      } catch (_: Exception) {
      }
      release()
    }
    player = null
    vibrator?.cancel()
  }

  private fun onTimeout() {
    current?.let {
      val event = AlarmStore(this).addEvent(it.key, "timeout", System.currentTimeMillis())
      MunshiAlarmsModule.emit(event)
      Notifications.cancel(this, it.requestCode)
    }
    stopRinging()
  }

  private fun stopRinging() {
    handler.removeCallbacks(timeout)
    stopSound()
    current = null
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
    stopSelf()
    RingActivity.finishAll()
  }

  private fun acquireWakeLock() {
    if (wakeLock?.isHeld == true) return
    wakeLock = getSystemService(PowerManager::class.java)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "munshi:ring")
      .apply { acquire(RING_MS + 10_000) }
  }

  override fun onDestroy() {
    handler.removeCallbacks(timeout)
    stopSound()
    wakeLock?.let { if (it.isHeld) it.release() }
    super.onDestroy()
  }

  companion object {
    private const val ACTION_STOP = "com.prashantdasari.munshi.alarms.STOP_RING"
    private const val RING_MS = 5 * 60 * 1000L
    private const val EXTRA_ITEM = "itemId"

    fun intent(context: Context, alarm: Alarm): Intent =
      Intent(context, RingService::class.java).putExtra("alarm", alarm.toJson().toString())

    private fun alarmFrom(intent: Intent): Alarm? =
      intent.getStringExtra("alarm")?.let { Alarm.fromJson(org.json.JSONObject(it)) }

    /** Stops the ring if it belongs to `itemId`. Safe if nothing is ringing. */
    fun stopItem(context: Context, itemId: String) {
      try {
        context.startService(Intent(context, RingService::class.java).setAction(ACTION_STOP).putExtra(EXTRA_ITEM, itemId))
      } catch (_: Exception) {
      }
    }

    /** Stops the ring for `requestCode`, or whatever is ringing when null. Safe if nothing is ringing. */
    fun stop(context: Context, requestCode: Int? = null) {
      val i = Intent(context, RingService::class.java).setAction(ACTION_STOP)
      if (requestCode != null) i.putExtra(AlarmReceiver.EXTRA_CODE, requestCode)
      try {
        context.startService(i)
      } catch (_: Exception) {
        // Not running and can't start from background: nothing is ringing.
      }
    }
  }
}
