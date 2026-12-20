package com.suraksha.ai

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import java.util.concurrent.Executors
import java.util.regex.Pattern

/**
 * Suraksha AI — Native Android NotificationListenerService
 *
 * Real, legitimate background notification monitoring service.
 * Intercepts Android notification events for WhatsApp, Telegram, etc.
 * Runs deduplication, lightweight signal filtering, calls Suraksha AI ML API,
 * stores real threat records, and triggers deep-linked alert notifications.
 *
 * Runs completely independent of whether the React Native UI is active.
 */
class SurakshaNotificationListenerService : NotificationListenerService() {

    companion object {
        private const val TAG = "SurakshaNotifService"
        const val CHANNEL_ID = "suraksha_scam_alerts"
        const val CHANNEL_NAME = "Suraksha AI Threat Alerts"
        const val PREFS_NAME = "suraksha_native_prefs"
        const val KEY_THREATS_ARRAY = "suraksha_detected_threats_json"
        const val KEY_STATS_THREATS = "suraksha_stats_threats_blocked"
        const val KEY_STATS_SCANS = "suraksha_stats_scans_today"
        const val KEY_LAST_NOTIF_TIME = "suraksha_last_notif_timestamp"
        const val KEY_LAST_THREAT_ID = "suraksha_last_threat_id"
        const val KEY_LAST_RISK = "suraksha_last_risk"
        const val KEY_LAST_CATEGORY = "suraksha_last_category"
        const val KEY_LAST_SOURCE = "suraksha_last_source"

        var isServiceConnected: Boolean = false
            private set

        var lastNotificationTimestamp: Long = 0
            private set

        var lastAnalysisTimestamp: Long = 0
            private set

        var lastThreatId: String = ""
            private set

        var lastRiskLevel: String = ""
            private set

        var lastCategory: String = ""
            private set

        var lastSourceApp: String = ""
            private set

        // In-memory hash cache for 60s deduplication (max 200 items)
        private val recentHashes = object : LinkedHashMap<String, Long>(200, 0.75f, true) {
            override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Long>?): Boolean {
                return size > 200
            }
        }

        // Executor for off-main-thread network / processing tasks
        private val executor = Executors.newSingleThreadExecutor()

        // Suspicious keywords pre-filter regex
        private val SUSPICIOUS_PATTERN = Pattern.compile(
            "\\b(otp|kyc|block|blocked|freeze|frozen|bank|police|cbi|customs|custom|parcel|digital arrest|verify|verification|payment|upi|reward|lottery|investment|job offer|urgent|urgently|immediately|click|link|money|threat|arrest|warrant|apk|download|sim|electricity|bill|discom|sbi|hdfc|icici|axis|paytm|phonepe|gpay|debit card|pan card|aadhaar|khaata|band|inaam|pension|bijli|arrested|narcotics)\\b",
            Pattern.CASE_INSENSITIVE
        )
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        isServiceConnected = true
        Log.i(TAG, "✓ SurakshaNotificationListenerService connected and active.")
        createNotificationChannel()
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        isServiceConnected = false
        Log.w(TAG, "⚠ SurakshaNotificationListenerService disconnected.")
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return

        val packageName = sbn.packageName ?: return

        // 1. Ignore own notifications from Suraksha AI
        if (packageName == applicationContext.packageName || packageName == "com.suraksha.ai") {
            return
        }

        // 2. Identify Supported Source Apps
        val sourceApp = when (packageName) {
            "com.whatsapp", "com.whatsapp.w4b" -> "WhatsApp"
            "org.telegram.messenger", "org.telegram.messenger.web", "org.thunderdog.challegram", "org.telegram.plus" -> "Telegram"
            "com.google.android.apps.messaging", "com.samsung.android.messaging", "com.android.mms" -> "SMS"
            else -> null
        } ?: return // Ignore unsupported applications

        // Check user settings in SharedPreferences
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val isWhatsappEnabled = prefs.getBoolean("whatsapp_protection", true)
        val isTelegramEnabled = prefs.getBoolean("telegram_protection", true)
        val isSmsEnabled = prefs.getBoolean("sms_protection", true)
        val isAnalyzeAll = prefs.getBoolean("analyze_all", false)

        if (sourceApp == "WhatsApp" && !isWhatsappEnabled) return
        if (sourceApp == "Telegram" && !isTelegramEnabled) return
        if (sourceApp == "SMS" && !isSmsEnabled) return

        // 3. Extract Notification Content
        val notification = sbn.notification ?: return
        val extras: Bundle = notification.extras ?: return

        val title = extras.getString(Notification.EXTRA_TITLE)
            ?: extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()
            ?: "Unknown Sender"

        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()
            ?: extras.getString(Notification.EXTRA_TEXT)

        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
            ?: extras.getString(Notification.EXTRA_BIG_TEXT)

        val subText = extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString()

        // Choose richest available message content
        val rawMessage = when {
            !bigText.isNullOrBlank() -> bigText
            !text.isNullOrBlank() -> text
            !subText.isNullOrBlank() -> subText
            else -> null
        }

        if (rawMessage.isNullOrBlank() || rawMessage.trim().length < 4) {
            return
        }

        val cleanMessage = rawMessage.trim()
        val timestamp = System.currentTimeMillis()
        lastNotificationTimestamp = timestamp

        // 4. Deduplication
        val messageHash = computeSha256("$sourceApp:$title:$cleanMessage")
        synchronized(recentHashes) {
            val lastSeen = recentHashes[messageHash]
            if (lastSeen != null && (timestamp - lastSeen) < 60000) {
                // Duplicate within 60s — ignore
                return
            }
            recentHashes[messageHash] = timestamp
        }

        // 5. Lightweight Pre-Filter
        if (!isAnalyzeAll) {
            val matcher = SUSPICIOUS_PATTERN.matcher(cleanMessage)
            if (!matcher.find()) {
                // Safe content — no scam triggers found, bypass backend to conserve battery & network
                return
            }
        }

        // 6. Process in Background Executor
        executor.execute {
            processMessageAnalysis(sourceApp, title, cleanMessage, timestamp)
        }
    }

    /**
     * Runs Layer A (On-Device ONNX Transformer) + Layer B (Offline SurakshaNLP Heuristics)
     * directly on Android with zero internet or Colab dependency.
     */
    private fun processMessageAnalysis(
        sourceApp: String,
        sender: String,
        message: String,
        timestamp: Long
    ) {
        try {
            lastAnalysisTimestamp = System.currentTimeMillis()
            val onnxRes = OnnxScamClassifier.getInstance(applicationContext).classify(message)
            val heuristicJson = runLocalOfflineNLP(message, sourceApp)
            val isSafeGuard = heuristicJson.optBoolean("isLegitSafeGuard", false)

            // Calibrated Layer C Hybrid Combination in Kotlin
            val mlScore = if (onnxRes.success) (onnxRes.probability * 100.0).toInt() else -1
            val heuristicScore = heuristicJson.optInt("riskScore", 25)
            val heuristicCategory = heuristicJson.optString("scamCategory", "Suspicious Message")
            val hasStrongRule = heuristicJson.optBoolean("hasStrongRule", false)

            val combinedScore: Int
            val combinedRisk: String
            val sourceLabel: String

            if (isSafeGuard) {
                combinedScore = if (mlScore >= 0) minOf(25, (mlScore * 0.3).toInt()) else 10
                combinedRisk = "SAFE"
                sourceLabel = if (onnxRes.success) "on_device_onnx_hybrid" else "offline_heuristic"
            } else if (onnxRes.success) {
                combinedScore = if (hasStrongRule) {
                    maxOf(heuristicScore, ((mlScore * 0.55) + (heuristicScore * 0.45)).toInt())
                } else {
                    ((mlScore * 0.72) + (heuristicScore * 0.28)).toInt()
                }.coerceIn(5, 99)

                combinedRisk = when {
                    combinedScore >= 82 -> "CRITICAL"
                    combinedScore >= 65 -> "HIGH"
                    combinedScore >= 40 -> "SUSPICIOUS"
                    else -> "SAFE"
                }
                sourceLabel = "on_device_onnx_hybrid"
            } else {
                combinedScore = heuristicScore
                combinedRisk = heuristicJson.optString("riskLevel", "SAFE")
                sourceLabel = "offline_heuristic"
            }

            val finalCategory = if (combinedRisk == "SAFE") "Safe Communication"
                else if (hasStrongRule) heuristicCategory
                else "ML Flagged Fraud / Social Engineering"

            val mlDetail = if (onnxRes.success) {
                " [On-Device ${onnxRes.architecture}: ${"%.1f".format(onnxRes.confidenceScore)}% scam prob in ${"%.1f".format(onnxRes.inferenceTimeMs)}ms]"
            } else ""

            val analysisJson = JSONObject().apply {
                put("riskLevel", combinedRisk)
                put("riskScore", combinedScore)
                put("scamCategory", finalCategory)
                put("explanation", heuristicJson.optString("explanation") + mlDetail)
                put("immediateAction", heuristicJson.optString("immediateAction"))
                put("source", sourceLabel)
                put("modelVersion", onnxRes.modelVersion)
            }

            val riskLevel = analysisJson.optString("riskLevel", "SAFE")
            val scamCategory = analysisJson.optString("scamCategory", "Suspicious Message")
            val explanation = analysisJson.optString("explanation", "Detected potential scam keywords.")
            val immediateAction = analysisJson.optString("immediateAction", "Do not share OTP or click links.")
            val riskScore = analysisJson.optInt("riskScore", 75)

            lastRiskLevel = riskLevel
            lastCategory = scamCategory
            lastSourceApp = sourceApp

            // 7. If Risk is SUSPICIOUS, HIGH, or CRITICAL -> Create Threat Record & Alert
            if (riskLevel == "CRITICAL" || riskLevel == "HIGH" || riskLevel == "SUSPICIOUS") {
                val threatId = "threat_" + UUID.randomUUID().toString().replace("-", "").take(12)
                lastThreatId = threatId

                val dateStr = SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.getDefault()).format(Date(timestamp))

                val threatRecord = JSONObject().apply {
                    put("id", threatId)
                    put("source", sourceApp)
                    put("sender", sender)
                    put("timestamp", dateStr)
                    put("detectedAtTimestamp", timestamp)
                    put("inputType", "TEXT")
                    put("riskLevel", riskLevel)
                    put("riskScore", riskScore)
                    put("scamCategory", scamCategory)
                    put("explanation", explanation)
                    put("immediateAction", immediateAction)
                    put("inputContent", message)
                    put("automatic", true)
                    put("isRead", false)
                    put("evidenceSaved", false)
                    put("isReported", false)
                    put("analysisResult", analysisJson)
                }

                // Persist threat record in SharedPreferences for React Native
                saveThreatRecord(threatRecord)

                // Post Android System Alert Notification
                postScamAlertNotification(threatId, sourceApp, sender, scamCategory, riskLevel, explanation, immediateAction)

                // Dispatch to React Native UI if module is registered
                SurakshaNotificationModule.notifyThreatDetected(threatRecord.toString())
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error processing notification message", e)
        }
    }

    /**
     * Local offline SurakshaNLP heuristics (Layer B) + anti-false-positive safeguards
     */
    private fun runLocalOfflineNLP(text: String, source: String): JSONObject {
        val lower = text.lowercase(Locale.ROOT)
        val hasBadUrl = lower.contains("http") || lower.contains("bit.ly") || lower.contains("tinyurl") || lower.contains(".apk")
        val isLegitOtp = lower.contains("otp") && (lower.contains("do not share") || lower.contains("never share")) && !hasBadUrl
        val isLegitDelivery = (lower.contains("amazon") || lower.contains("swiggy") || lower.contains("zomato") || lower.contains("flipkart")) &&
            (lower.contains("delivered") || lower.contains("out for delivery") || lower.contains("order")) &&
            !lower.contains("customs") && !lower.contains("seized") && !hasBadUrl

        if (isLegitOtp || isLegitDelivery) {
            return JSONObject().apply {
                put("riskLevel", "SAFE")
                put("riskScore", 8)
                put("scamCategory", if (isLegitOtp) "Legitimate OTP / Transaction" else "Legitimate Delivery Update")
                put("explanation", "Verified standard notification with anti-fraud safety notice.")
                put("immediateAction", "No action required.")
                put("isLegitSafeGuard", true)
                put("hasStrongRule", false)
                put("source", "offline_heuristic")
            }
        }

        var riskScore = 20
        var riskLevel = "SAFE"
        var category = "General Message"
        var explanation = "Evaluated locally via SurakshaNLP heuristics."
        var immediateAction = "Verify sender identity before clicking links or sharing OTPs."
        var hasStrongRule = false

        if (lower.contains("digital arrest") || lower.contains("cbi") || lower.contains("skype") || lower.contains("warrant")) {
            riskScore = 95
            riskLevel = "CRITICAL"
            category = "Digital Arrest Extortion"
            explanation = "Fake law enforcement / CBI impersonation threat detected."
            immediateAction = "Disconnect immediately. Police/CBI never arrest via WhatsApp/Skype."
            hasStrongRule = true
        } else if (lower.contains("kyc") || lower.contains("block") || lower.contains("freeze") || lower.contains("yono") || lower.contains("बंद") || lower.contains("બંધ")) {
            riskScore = 90
            riskLevel = "HIGH"
            category = "Bank / KYC Deception"
            explanation = "Fake urgency claiming your bank account or card will be blocked."
            immediateAction = "Do NOT click the link. Banks never send blocking threats via personal numbers."
            hasStrongRule = true
        } else if (lower.contains("electricity") || lower.contains("bijli") || lower.contains("power cut") || lower.contains("discom") || lower.contains("વીજળી")) {
            riskScore = 85
            riskLevel = "HIGH"
            category = "Electricity Bill Scam"
            explanation = "Threatening immediate disconnection of electricity."
            immediateAction = "Do NOT call the number. Check your official electricity provider portal."
            hasStrongRule = true
        } else if ((lower.contains("otp") || lower.contains("upi pin") || lower.contains("cvv")) && (lower.contains("share") || lower.contains("send") || lower.contains("verify") || hasBadUrl)) {
            riskScore = 88
            riskLevel = "HIGH"
            category = "Credential Harvesting"
            explanation = "Demands sensitive OTP or UPI credentials."
            immediateAction = "Never share OTP or enter your UPI PIN to receive money."
            hasStrongRule = true
        } else if (lower.contains("fedex") || lower.contains("dhl") || lower.contains("customs") || lower.contains("parcel") || lower.contains("trai")) {
            riskScore = 80
            riskLevel = "HIGH"
            category = "Courier / Customs Seizure"
            explanation = "Fraudulent parcel or TRAI seizure notice demanding settlement payment."
            immediateAction = "Do NOT pay customs or clearance fees over UPI or phone."
            hasStrongRule = true
        } else if (lower.contains("lottery") || lower.contains("kbc") || lower.contains("prize") || lower.contains("inaam")) {
            riskScore = 75
            riskLevel = "HIGH"
            category = "Lottery & Prize Advance-Fee"
            explanation = "Fake lottery prize requesting upfront processing or registration fees."
            immediateAction = "Never pay fees to claim a lottery or prize."
            hasStrongRule = true
        } else if (lower.contains("job") || lower.contains("part time") || lower.contains("daily income") || lower.contains("telegram")) {
            riskScore = 75
            riskLevel = "HIGH"
            category = "Task / Investment Fraud"
            explanation = "Promises unrealistic daily income for simple tasks."
            immediateAction = "Do not pay any 'registration' or 'prepaid task' fee."
            hasStrongRule = true
        }

        return JSONObject().apply {
            put("riskLevel", riskLevel)
            put("riskScore", riskScore)
            put("scamCategory", category)
            put("explanation", explanation)
            put("immediateAction", immediateAction)
            put("isLegitSafeGuard", false)
            put("hasStrongRule", hasStrongRule)
            put("source", "offline_heuristic")
        }
    }

    /**
     * Persists threat record to SharedPreferences
     */
    private fun saveThreatRecord(threat: JSONObject) {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val existingStr = prefs.getString(KEY_THREATS_ARRAY, "[]") ?: "[]"
        val jsonArray = try { JSONArray(existingStr) } catch (e: Exception) { JSONArray() }

        // Prepend new threat
        val newArray = JSONArray()
        newArray.put(threat)
        for (i in 0 until jsonArray.length().coerceAtMost(49)) {
            newArray.put(jsonArray.get(i))
        }

        val totalThreats = prefs.getInt(KEY_STATS_THREATS, 0) + 1
        val totalScans = prefs.getInt(KEY_STATS_SCANS, 0) + 1

        prefs.edit()
            .putString(KEY_THREATS_ARRAY, newArray.toString())
            .putInt(KEY_STATS_THREATS, totalThreats)
            .putInt(KEY_STATS_SCANS, totalScans)
            .putString(KEY_LAST_THREAT_ID, threat.optString("id"))
            .putString(KEY_LAST_RISK, threat.optString("riskLevel"))
            .putString(KEY_LAST_CATEGORY, threat.optString("scamCategory"))
            .putString(KEY_LAST_SOURCE, threat.optString("source"))
            .putLong(KEY_LAST_NOTIF_TIME, System.currentTimeMillis())
            .apply()
    }

    /**
     * Posts real Android notification with deep link to ThreatDetailScreen
     */
    private fun postScamAlertNotification(
        threatId: String,
        source: String,
        sender: String,
        category: String,
        riskLevel: String,
        explanation: String,
        action: String
    ) {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (!prefs.getBoolean("show_notifications", true)) return

        val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        // Create Deep Link Intent: suraksha://threat/{threatId}
        val deepLinkIntent = Intent(Intent.ACTION_VIEW, Uri.parse("suraksha://threat/$threatId")).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("threatId", threatId)
            putExtra("source", source)
        }

        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }

        val pendingIntent = PendingIntent.getActivity(
            this,
            threatId.hashCode(),
            deepLinkIntent,
            flags
        )

        val notifBuilder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(applicationInfo.icon)
            .setContentTitle("⚠️ Possible Scam Detected — $source")
            .setContentText("$category ($riskLevel RISK)")
            .setStyle(
                NotificationCompat.BigTextStyle()
                    .bigText("🚨 $category ($riskLevel RISK)\n\n$explanation\n\n👉 $action\n\nTap to view full forensic dossier.")
            )
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .setColor(0xEF4444) // Red alert color

        val notifId = (System.currentTimeMillis() % 100000).toInt()
        notificationManager.notify(notifId, notifBuilder.build())
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "High priority scam and extortion alert notifications from Suraksha AI"
                enableLights(true)
                enableVibration(true)
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }

    private fun computeSha256(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val bytes = digest.digest(input.toByteArray(Charsets.UTF_8))
        return bytes.joinToString("") { "%02x".format(it) }
    }
}
