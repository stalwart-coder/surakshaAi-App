package com.suraksha.ai

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONArray
import org.json.JSONObject

class SurakshaNotificationModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val MODULE_NAME = "SurakshaNotificationModule"
        private var activeReactContext: ReactApplicationContext? = null

        fun notifyThreatDetected(threatJsonStr: String) {
            activeReactContext?.let { context ->
                if (context.hasActiveReactInstance()) {
                    val map = Arguments.createMap().apply {
                        putString("threatJson", threatJsonStr)
                    }
                    context
                        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit("onThreatDetected", map)
                }
            }
        }
    }

    init {
        activeReactContext = reactContext
    }

    override fun getName(): String = MODULE_NAME

    /**
     * Checks if Notification Listener Service access is TRULY enabled in Android Settings
     */
    @ReactMethod
    fun isNotificationAccessGranted(promise: Promise) {
        try {
            val packageName = reactContext.packageName
            val flat = Settings.Secure.getString(
                reactContext.contentResolver,
                "enabled_notification_listeners"
            )
            val isGranted = flat != null && flat.contains(packageName)
            promise.resolve(isGranted)
        } catch (e: Exception) {
            promise.reject("ERR_PERMISSION_CHECK", e.message, e)
        }
    }

    /**
     * Opens Android System Notification Access Settings page
     */
    @ReactMethod
    fun openNotificationAccessSettings(promise: Promise) {
        try {
            val intent = Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS").apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            try {
                val fallbackIntent = Intent(Settings.ACTION_NOTIFICATION_SETTINGS).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                }
                reactContext.startActivity(fallbackIntent)
                promise.resolve(true)
            } catch (fallbackEx: Exception) {
                promise.reject("ERR_OPEN_SETTINGS", fallbackEx.message, fallbackEx)
            }
        }
    }

    /**
     * Returns full diagnostic metrics for the developer screen
     */
    @ReactMethod
    fun getDiagnostics(promise: Promise) {
        try {
            val packageName = reactContext.packageName
            val flat = Settings.Secure.getString(
                reactContext.contentResolver,
                "enabled_notification_listeners"
            )
            val isPermissionGranted = flat != null && flat.contains(packageName)

            val prefs = reactContext.getSharedPreferences(
                SurakshaNotificationListenerService.PREFS_NAME,
                Context.MODE_PRIVATE
            )

            val map: WritableMap = Arguments.createMap().apply {
                putBoolean("isServiceConnected", SurakshaNotificationListenerService.isServiceConnected)
                putBoolean("isPermissionGranted", isPermissionGranted)
                putBoolean("whatsappEnabled", prefs.getBoolean("whatsapp_protection", true))
                putBoolean("telegramEnabled", prefs.getBoolean("telegram_protection", true))
                putBoolean("smsEnabled", prefs.getBoolean("sms_protection", true))
                putBoolean("analyzeAll", prefs.getBoolean("analyze_all", false))
                putBoolean("saveHistory", prefs.getBoolean("save_history", true))
                putBoolean("showNotifications", prefs.getBoolean("show_notifications", true))
                putDouble("lastNotificationTimestamp", SurakshaNotificationListenerService.lastNotificationTimestamp.toDouble())
                putDouble("lastAnalysisTimestamp", SurakshaNotificationListenerService.lastAnalysisTimestamp.toDouble())
                putString("lastThreatId", prefs.getString(SurakshaNotificationListenerService.KEY_LAST_THREAT_ID, ""))
                putString("lastRisk", prefs.getString(SurakshaNotificationListenerService.KEY_LAST_RISK, ""))
                putString("lastCategory", prefs.getString(SurakshaNotificationListenerService.KEY_LAST_CATEGORY, ""))
                putString("lastSource", prefs.getString(SurakshaNotificationListenerService.KEY_LAST_SOURCE, ""))
                putInt("totalThreatsBlocked", prefs.getInt(SurakshaNotificationListenerService.KEY_STATS_THREATS, 0))
                putInt("totalScansToday", prefs.getInt(SurakshaNotificationListenerService.KEY_STATS_SCANS, 0))
            }

            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("ERR_DIAGNOSTICS", e.message, e)
        }
    }

    /**
     * Retrieves stored threats captured by the native background service
     */
    @ReactMethod
    fun getStoredThreats(promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                SurakshaNotificationListenerService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val threatsJsonStr = prefs.getString(
                SurakshaNotificationListenerService.KEY_THREATS_ARRAY,
                "[]"
            ) ?: "[]"
            promise.resolve(threatsJsonStr)
        } catch (e: Exception) {
            promise.reject("ERR_GET_THREATS", e.message, e)
        }
    }

    /**
     * Clears stored threats captured by the native background service
     */
    @ReactMethod
    fun clearStoredThreats(promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                SurakshaNotificationListenerService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            prefs.edit()
                .putString(SurakshaNotificationListenerService.KEY_THREATS_ARRAY, "[]")
                .putInt(SurakshaNotificationListenerService.KEY_STATS_THREATS, 0)
                .apply()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_CLEAR_THREATS", e.message, e)
        }
    }

    /**
     * Updates native auto-protection settings from React Native toggles
     */
    @ReactMethod
    fun updateAutoProtectionSettings(settingsMap: ReadableMap, promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                SurakshaNotificationListenerService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val editor = prefs.edit()

            if (settingsMap.hasKey("whatsappProtection")) {
                editor.putBoolean("whatsapp_protection", settingsMap.getBoolean("whatsappProtection"))
            }
            if (settingsMap.hasKey("telegramProtection")) {
                editor.putBoolean("telegram_protection", settingsMap.getBoolean("telegramProtection"))
            }
            if (settingsMap.hasKey("smsProtection")) {
                editor.putBoolean("sms_protection", settingsMap.getBoolean("smsProtection"))
            }
            if (settingsMap.hasKey("smsAnalyzeAll")) {
                editor.putBoolean("analyze_all", settingsMap.getBoolean("smsAnalyzeAll"))
            }
            if (settingsMap.hasKey("saveHistory")) {
                editor.putBoolean("save_history", settingsMap.getBoolean("saveHistory"))
            }
            if (settingsMap.hasKey("showNotifications")) {
                editor.putBoolean("show_notifications", settingsMap.getBoolean("showNotifications"))
            }

            editor.apply()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_UPDATE_SETTINGS", e.message, e)
        }
    }

    @ReactMethod
    fun addListener(eventName: String?) {}

    @ReactMethod
    fun removeListeners(count: Double?) {}
}
