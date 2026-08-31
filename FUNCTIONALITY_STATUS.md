# Suraksha AI — Functionality & Implementation Status

## Overview

Suraksha AI is a genuine cyber safety application built for Android with a React Native frontend, native Android Kotlin background services, and a Node.js/Express backend with real ML scam intelligence.

---

## 1. Architecture Overview

```
Android OS Notification System (WhatsApp / Telegram / SMS)
  ↓
Android Notification Posted (StatusBarNotification)
  ↓
[Native Android] SurakshaNotificationListenerService (Kotlin)
  ├─ 1. Package Identification (com.whatsapp, org.telegram.messenger, SMS)
  ├─ 2. Ignore self-notifications (com.suraksha.ai)
  ├─ 3. Content Extraction (EXTRA_TITLE, EXTRA_TEXT, EXTRA_BIG_TEXT, EXTRA_SUB_TEXT)
  ├─ 4. SHA-256 Hash Deduplication (60-second sliding window, max 200 items)
  ├─ 5. Local Suspicious Pre-Filter (detects Hinglish/English scam keywords)
  ├─ 6. Background HTTP Dispatch to Suraksha AI ML API (`/api/scan/text`)
  ├─ 7. Threat Evaluation:
  │     └─ If Risk is SUSPICIOUS, HIGH, or CRITICAL:
  │           ├─ Generate real unique ID (`threat_{timestamp}_{uuid}`)
  │           ├─ Persist Threat Record in SharedPreferences
  │           ├─ Post Native Android Alert Notification with High Priority
  │           ├─ Attach PendingIntent Deep Link (`suraksha://threat/{threatId}`)
  │           └─ Dispatch real-time event to React Native JS runtime via EventEmitter
```

---

## 2. Files Created & Modified

### Native Android Layer
- **`android/app/src/main/java/com/suraksha/ai/SurakshaNotificationListenerService.kt`**: Native Android `NotificationListenerService` that intercepts WhatsApp/Telegram/SMS notifications, performs in-memory deduplication, runs local suspicious-signal filtering, calls the ML API, saves real threat records, and triggers deep-linked alert notifications.
- **`android/app/src/main/java/com/suraksha/ai/SurakshaNotificationModule.kt`**: React Native bridge module exposing real `isNotificationAccessGranted()`, `openNotificationAccessSettings()`, `getDiagnostics()`, `getStoredThreats()`, `clearStoredThreats()`, and `updateAutoProtectionSettings()`.
- **`android/app/src/main/java/com/suraksha/ai/SurakshaNotificationPackage.kt`**: Registers the native module in React Native's package list.
- **`android/app/src/main/java/com/suraksha/ai/MainApplication.kt`**: Added `SurakshaNotificationPackage()` to `getPackages()`.
- **`android/app/src/main/AndroidManifest.xml`**: Declared `SurakshaNotificationListenerService` with `android.permission.BIND_NOTIFICATION_LISTENER_SERVICE`, deep link scheme `suraksha://`, and cleartext traffic for local development.

### React Native Frontend Layer
- **`src/services/native/notificationListenerModule.ts`**: TypeScript bridge with full type definitions and event listeners.
- **`src/screens/ThreatDetailScreen.tsx`**: Forensic dossier screen displaying risk level, scam category, platform source, sender, timestamp, detected message content, ML reasoning, actionable safety checklist, entity lookups (URL, phone, UPI), and actions (Save to Vault, Export Dossier, Report Scam 1930, Delete).
- **`src/screens/DeveloperDiagnosticsScreen.tsx`**: Live telemetry screen showing service connection, actual permission status, package listener states, ML API health, last notification timestamp, and test triggers.
- **`src/screens/AutoProtectionScreen.tsx`**: Updated to query real native Android permission state, sync user toggles with native SharedPreferences, and launch notification settings.
- **`src/screens/HomeScreen.tsx`**: Added dynamic **Recent Threats** card showing real stored alerts and live telemetry stats (starts at 0 on clean install, increments upon real threat detection).
- **`App.tsx`**: Added deep link handler for `suraksha://threat/{id}`, notification response listener routing to `ThreatDetailScreen`, and real-time subscription to native threat events.

---

## 3. Features & Verification Matrix

| Feature | Status | Implementation Details |
|---|---|---|
| **Automatic Background Notification Monitoring** | ✅ Functional | Real `NotificationListenerService` in Kotlin. No JS timers, no simulated loops. |
| **Notification Deep Link (`suraksha://threat/{id}`)** | ✅ Functional | Tapping alert notification navigates directly to `ThreatDetailScreen`. |
| **Recent Threats on Home Screen** | ✅ Functional | Dynamically rendered from real alerts state. Empty state when 0 threats. |
| **Share Text → Suraksha AI** | ✅ Functional | `shareIntentHandler.ts` parses intent and executes ML analysis automatically. |
| **Share Audio → Suraksha AI** | ✅ Functional | Pre-fills audio URI and routes to real speech-to-text pipeline. |
| **Share Image / Screenshot → Suraksha AI** | ✅ Functional | Uses real Tesseract.js OCR on backend; no hardcoded transcripts. |
| **Real Speech-to-Text (STT)** | ✅ Functional | AssemblyAI / Whisper API integration via `sttService.js`. |
| **Real AI Safety Assistant** | ✅ Functional | Google Gemini Flash with Indian cyber safety system prompt + Hinglish support. |
| **Phone & UPI Community Lookup** | ✅ Functional | Real DB queries on `/api/lookup/phone` and `/api/lookup/upi`. |
| **Evidence Vault & History** | ✅ Functional | Persistent storage via `AsyncStorage` + backend DB. |
| **Default Theme** | ✅ Functional | Light Mode is default across all screens. |

---

## 4. Required Permissions

1. **Notification Access (`android.permission.BIND_NOTIFICATION_LISTENER_SERVICE`)**:
   - Required for automatic background monitoring of WhatsApp and Telegram notifications.
   - User must explicitly enable Suraksha AI in *Android Settings → Notification Access*.
2. **Post Notifications (`android.permission.POST_NOTIFICATIONS`)**:
   - Required on Android 13+ (API 33+) to display scam warning alerts.
3. **SMS (`android.permission.READ_SMS`, `RECEIVE_SMS`)**:
   - Used for inbox scanning on sideloaded APKs. If restricted by Google Play policy, "Share SMS → Suraksha AI" works as the privacy-compliant alternative.
4. **Camera / Storage (`CAMERA`, `READ_MEDIA_IMAGES`, `READ_MEDIA_AUDIO`)**:
   - Used for picking screenshots and audio files from the device.

---

## 5. Physical Device End-to-End Test Procedure

1. **Build & Install APK**:
   ```bash
   cd android
   ./gradlew assembleDebug
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```
2. **First Launch**:
   - Open Suraksha AI. Complete onboarding.
   - Verify Home Screen shows **0 Threats Blocked**, **0 Scans Today**, and *"No suspicious activity detected yet"*.
3. **Enable Notification Protection**:
   - Navigate to *Settings → Automatic Protection*.
   - Notice status displays: `⚠ Notification Access Needed`.
   - Tap *Enable Notification Access* → opens Android Notification Access settings.
   - Toggle **Suraksha AI** to **ON** and confirm.
   - Return to the app → status updates to **`✓ Notification Access Active`**.
4. **Test WhatsApp / Telegram Interception**:
   - Close or background Suraksha AI.
   - From another phone, send a WhatsApp scam message (e.g., *"Dear customer, your SBI account is blocked. Update KYC immediately at http://sbi-kyc-verify.top"*).
   - WhatsApp notification arrives in the system tray.
   - `SurakshaNotificationListenerService` intercepts preview text, deduplicates, and evaluates via ML API.
   - Suraksha AI posts high-priority alert notification: **`⚠️ Possible Scam Detected — WhatsApp: Bank / KYC Deception (HIGH RISK)`**.
5. **Test Deep Link to Threat Detail**:
   - Tap the Suraksha AI alert notification.
   - Suraksha AI opens directly into **`ThreatDetailScreen`** showing the exact detected message, sender, risk level, ML reasons, and safety actions.
6. **Verify Home Screen & Deduplication**:
   - Press Back to Home screen.
   - Recent Threats now displays **1 Threat Detected**.
   - Send the same message again → verified that deduplication ignores duplicate notification updates within 60s.

---

## 6. Known Android & Platform Limitations

- **Muted or Hidden Chats**: If a WhatsApp or Telegram chat is muted or configured with *"Hide content in lock screen"*, Android will not expose readable preview text to `NotificationListenerService`.
- **Private App Storage**: `NotificationListenerService` cannot read WhatsApp's internal encrypted SQLite databases or voice note audio files directly. Voice notes must be shared via *Share → Suraksha AI*.
- **Android Force-Stop**: If the user explicitly force-stops Suraksha AI from Android App Info, the OS halts all background services until the user manually launches the app again (standard Android security policy).
