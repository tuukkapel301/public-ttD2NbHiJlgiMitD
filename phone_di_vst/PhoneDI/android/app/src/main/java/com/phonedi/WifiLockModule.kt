package com.phonedi

import android.content.Context
import android.content.Intent
import android.net.wifi.WifiManager
import android.os.Build
import android.os.PowerManager
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class WifiLockModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private var wifiLock: WifiManager.WifiLock? = null
    private var wakeLock: PowerManager.WakeLock? = null

    override fun getName() = "WifiLock"

    @ReactMethod
    fun acquire() {
        // Käynnistä foreground service ensin
        val intent = Intent(reactApplicationContext, AudioStreamService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            reactApplicationContext.startForegroundService(intent)
        } else {
            reactApplicationContext.startService(intent)
        }

        // Sitten wifi + wake lock kuten ennen
        val wifi = reactApplicationContext
            .getSystemService(Context.WIFI_SERVICE) as WifiManager
        wifiLock = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            wifi.createWifiLock(WifiManager.WIFI_MODE_FULL_LOW_LATENCY, "PhoneDI")
        } else {
            @Suppress("DEPRECATION")
            wifi.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "PhoneDI")
        }
        wifiLock?.acquire()

        val power = reactApplicationContext
            .getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = power.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK, "PhoneDI::AudioStream"
        )
        wakeLock?.acquire()
    }

    @ReactMethod
    fun release() {
        val intent = Intent(reactApplicationContext, AudioStreamService::class.java)
        reactApplicationContext.stopService(intent)
        wifiLock?.release(); wifiLock = null
        wakeLock?.release(); wakeLock = null
    }
}