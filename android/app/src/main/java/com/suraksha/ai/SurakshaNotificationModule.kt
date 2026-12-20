package com.suraksha.ai

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.util.Log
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
import java.io.File
import java.io.FileOutputStream

class SurakshaNotificationModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val MODULE_NAME = "SurakshaNotificationModule"
        private const val TAG = "SurakshaNotifModule"
        private var activeReactContext: ReactApplicationContext? = null
        private var pendingSharedContent: WritableMap? = null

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

        fun handleIncomingIntent(intent: Intent?, context: Context) {
            if (intent == null) return
            val action = intent.action ?: return

            if (action == Intent.ACTION_SEND || action == Intent.ACTION_SEND_MULTIPLE) {
                try {
                    val mimeType = intent.type ?: "text/plain"
                    val sharedMap = Arguments.createMap()

                    if (mimeType.startsWith("text/")) {
                        val text = intent.getStringExtra(Intent.EXTRA_TEXT)
                            ?: intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()
                            ?: intent.getStringExtra(Intent.EXTRA_SUBJECT)
                            ?: ""

                        if (text.isNotBlank()) {
                            val isUrl = text.trim().startsWith("http://", ignoreCase = true) ||
                                    text.trim().startsWith("https://", ignoreCase = true) ||
                                    (text.trim().contains(".") && !text.trim().contains(" ") && text.trim().length > 4)

                            sharedMap.putString("type", if (isUrl) "LINK" else "TEXT")
                            sharedMap.putString("text", text.trim())
                            sharedMap.putString("mimeType", mimeType)
                        }
                    } else if (mimeType.startsWith("image/")) {
                        val streamUri = if (action == Intent.ACTION_SEND_MULTIPLE) {
                            intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)?.firstOrNull()
                        } else {
                            intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
                        } ?: intent.clipData?.getItemAt(0)?.uri

                        if (streamUri != null) {
                            val localFile = copyStreamToCache(streamUri, context, "shared_img", ".jpg")
                            if (localFile != null && localFile.exists()) {
                                sharedMap.putString("type", "IMAGE")
                                sharedMap.putString("uri", "file://${localFile.absolutePath}")
                                sharedMap.putString("fileName", localFile.name)
                                sharedMap.putString("mimeType", mimeType)
                            }
                        }
                    } else if (mimeType.startsWith("audio/") || mimeType.contains("audio")) {
                        val streamUri = if (action == Intent.ACTION_SEND_MULTIPLE) {
                            intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)?.firstOrNull()
                        } else {
                            intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
                        } ?: intent.clipData?.getItemAt(0)?.uri

                        if (streamUri != null) {
                            val ext = when {
                                mimeType.contains("mp3") || mimeType.contains("mpeg") -> ".mp3"
                                mimeType.contains("wav") -> ".wav"
                                mimeType.contains("m4a") || mimeType.contains("mp4") -> ".m4a"
                                mimeType.contains("aac") -> ".aac"
                                mimeType.contains("ogg") -> ".ogg"
                                else -> ".m4a"
                            }
                            val localFile = copyStreamToCache(streamUri, context, "shared_audio", ext)
                            if (localFile != null && localFile.exists()) {
                                sharedMap.putString("type", "AUDIO")
                                sharedMap.putString("uri", "file://${localFile.absolutePath}")
                                sharedMap.putString("fileName", localFile.name)
                                sharedMap.putString("mimeType", mimeType)
                            }
                        }
                    }

                    if (sharedMap.hasKey("type")) {
                        pendingSharedContent = sharedMap

                        activeReactContext?.let { reactCtx ->
                            if (reactCtx.hasActiveReactInstance()) {
                                reactCtx
                                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                                    .emit("onSharedContentReceived", sharedMap)
                            }
                        }
                    }
                } catch (e: Exception) {
                    Log.e(TAG, "Error handling incoming share intent", e)
                }
            }
        }

        private fun copyStreamToCache(uri: Uri, context: Context, prefix: String, extension: String): File? {
            return try {
                val cacheDir = File(context.cacheDir, "shared_incoming").apply { if (!exists()) mkdirs() }
                val targetFile = File(cacheDir, "${prefix}_${System.currentTimeMillis()}$extension")

                context.contentResolver.openInputStream(uri)?.use { input ->
                    FileOutputStream(targetFile).use { output ->
                        input.copyTo(output)
                    }
                }
                targetFile
            } catch (e: Exception) {
                Log.e(TAG, "Failed to copy stream from URI: $uri", e)
                null
            }
        }
    }

    init {
        activeReactContext = reactContext
    }

    override fun getName(): String = MODULE_NAME

    /**
     * Retrieves any pending shared content that launched or resumed the app
     */
    @ReactMethod
    fun getInitialSharedContent(promise: Promise) {
        try {
            val content = pendingSharedContent
            promise.resolve(content)
        } catch (e: Exception) {
            promise.resolve(null)
        }
    }

    /**
     * Clears shared content after it has been consumed by React Native
     */
    @ReactMethod
    fun clearSharedContent(promise: Promise) {
        pendingSharedContent = null
        promise.resolve(true)
    }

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
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            try {
                val fallbackIntent = Intent(Settings.ACTION_SETTINGS).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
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
            if (settingsMap.hasKey("backendUrl")) {
                editor.putString("backend_url", settingsMap.getString("backendUrl") ?: "")
            }
            if (settingsMap.hasKey("authToken")) {
                editor.putString("auth_token", settingsMap.getString("authToken") ?: "")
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
