# Suraksha AI — Setup & Build Guide

Suraksha AI is a real-world cyber safety and fraud detection application for Indian mobile users, featuring automatic background scam message detection (via Android's `NotificationListenerService`), real-time speech analysis, document OCR, link inspection, and AI assistance.

---

## 1. Prerequisites

- **Node.js**: v18+ or v20+
- **Java Development Kit (JDK)**: JDK 17 (recommended for React Native 0.76 & Android Gradle Plugin 8)
- **Android SDK & Build Tools**: Android SDK 34/35
- **Expo CLI**: Installed via npm (`npx expo`)

---

## 2. API Keys Configuration

Copy [`server/.env.example`](file:///d:/projects/suraksha%20ai%20app/server/.env.example) to `server/.env` and configure your keys:

```ini
PORT=4000
JWT_SECRET=suraksha_secret_jwt_key_2026

# Google Gemini Flash (Free tier: 15 req/min)
# Get key at: https://aistudio.google.com/app/apikey
GEMINI_API_KEY=your_gemini_api_key_here

# AssemblyAI Speech-to-Text (Free tier: 5 hours/month)
# Get key at: https://www.assemblyai.com/
ASSEMBLYAI_API_KEY=your_assemblyai_api_key_here
STT_PROVIDER=assemblyai
```

---

## 3. Running the Backend Server

Start the Node.js backend:

```bash
cd server
node index.js
```

Backend will start on `http://localhost:4000` with the following endpoints:
- `POST /api/scan/text` — MuRIL ML scam intelligence engine
- `POST /api/scan/link` — Phishing and homograph inspection
- `POST /api/scan/image` — Tesseract.js multilingual OCR pipeline
- `POST /api/scan/audio` — Asynchronous audio transcription & scam intent analysis
- `POST /api/lookup/phone` — Community phone report lookups
- `POST /api/lookup/upi` — Community UPI handle fraud lookups
- `POST /api/assistant/chat` — Google Gemini cyber safety assistant

---

## 4. Building the Android APK

### Debug APK Build:
```bash
cd android
./gradlew.bat assembleDebug
```
The output APK is generated at:
`android/app/build/outputs/apk/debug/app-debug.apk`

### Installing on Connected Physical Device:
```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

---

## 5. End-to-End Automatic Message Protection Testing

1. **Grant Notification Access**:
   - Open Suraksha AI on your Android device.
   - Go to *Settings → Automatic Protection*.
   - Tap *Enable Notification Access* → toggle **Suraksha AI** ON in Android Settings.
2. **Background Test**:
   - Close or background Suraksha AI.
   - Receive a test WhatsApp/Telegram scam notification (e.g., *"Your SBI YONO account access will be terminated tonight. Submit PAN verification immediately at http://sbi-kyc-verify.top"*).
   - `SurakshaNotificationListenerService` automatically receives the notification, deduplicates, and evaluates it via the ML API.
   - Suraksha AI triggers an alert notification: **`⚠️ Possible Scam Detected — WhatsApp`**.
3. **Deep Link Verification**:
   - Tap the Suraksha AI alert notification.
   - Suraksha AI opens directly to **`ThreatDetailScreen`** showing the exact detected message, sender, risk level, ML reasons, and safety actions.
