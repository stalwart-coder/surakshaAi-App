# Suraksha AI — Multilingual Cyber Fraud Detection & Protection Platform

Suraksha AI is a full-stack Android & React Native (Expo SDK 52) cybersecurity application designed for Indian mobile users. It detects multilingual cyber scams across **Hindi, Hinglish, Gujarati, Gujlish, Bengali, Tamil, and English**, monitors Android messaging notifications in real time via Kotlin `NotificationListenerService`, inspects phishing URLs, extracts text from screenshots via Tesseract.js OCR, transcribes voice notes via AssemblyAI, answers safety queries via Google Gemini Flash, manages SHA-256 deduplicated forensic evidence, and coordinates Family Circle threat alerts.

---

## 1. Architecture Overview

- **Offline Multilingual AI Layer (Zero Internet / Zero Colab Dependency)**:
  - **Layer A1 — Android ONNX Runtime (`android/app/src/main/java/com/suraksha/ai/OnnxScamClassifier.kt`)**: Runs quantized INT8 `SurakshaMiniTransformer` (`model.quant.onnx`, `1.19 MB`, `97.15%` accuracy, `0.9602` F1) natively on CPU via `com.microsoft.onnxruntime:onnxruntime-android:1.20.0` + Multilingual WordPiece tokenizer (`vocab.txt`).
  - **Layer A2 — Portable Character N-gram ML (`src/constants/tfidfCharModel.json`)**: `173 KB` `CharWB(3-4)` TF-IDF + LogisticRegression classifier (`0.9836` F1, `0.50 ms` median latency) for sub-ms JS/Web/Android hybrid calibration.
  - **Layer B — `SurakshaNLP™` Heuristic Engine**: Deterministic detection for 8 scam categories, 7 Indian/mixed languages, 7 manipulation tactics, URL/UPI/phone extraction, and legitimate OTP/delivery anti-false-positive safeguards.
  - **Layer C — Calibrated Hybrid Decision Engine (`src/services/ai/offlineMLService.ts`)**: Combines ML probabilities with heuristics and phishing URL signals into `SCAM`, `SPAM`, `LEGITIMATE`, or `UNCERTAIN`.
- **Training & Reproducible Colab Pipeline (`ml/`)**:
  - Dataset acquisition & template-deduplicated split: [`ml/scripts/prepare_dataset.py`](file:///d:/projects/suraksha%20ai%20app/ml/scripts/prepare_dataset.py)
  - Local training, ONNX export & INT8 quantization: [`ml/scripts/train_and_export.py`](file:///d:/projects/suraksha%20ai%20app/ml/scripts/train_and_export.py)
  - Google Colab GPU notebook (`google/muril-base-cased` & DistilBERT): [`ml/notebooks/SurakshaAI_Offline_Multilingual_Training.ipynb`](file:///d:/projects/suraksha%20ai%20app/ml/notebooks/SurakshaAI_Offline_Multilingual_Training.ipynb)
  - Full reports: [`docs/DATASETS_AND_LICENSES.md`](file:///d:/projects/suraksha%20ai%20app/docs/DATASETS_AND_LICENSES.md), [`docs/MODEL_EVALUATION_REPORT.md`](file:///d:/projects/suraksha%20ai%20app/docs/MODEL_EVALUATION_REPORT.md), [`docs/OFFLINE_ARCHITECTURE.md`](file:///d:/projects/suraksha%20ai%20app/docs/OFFLINE_ARCHITECTURE.md)
- **Mobile Frontend (`src/`, `App.tsx`)**: React Native + Expo SDK 52 (TypeScript), AsyncStorage client persistence, PIN App Lock (salted SHA-256), offline Scan History & Evidence Vault, Family Circle, SOS Emergency Protocol (`1930` / `cybercrime.gov.in`).
- **Native Android Layer (`android/app/src/main/java/com/suraksha/ai/`)**: Offline-first `SurakshaNotificationListenerService.kt` powered by `OnnxScamClassifier.kt` + `SurakshaOnnxModule.kt` + `SurakshaNotificationModule.kt`.
- **Cloud-Enhanced Backend API (`server/`)**: Express 5 REST API for Tesseract.js OCR, AssemblyAI STT, Gemini Flash Assistant, and community Phone/UPI lookups when online.

---

## 2. Prerequisites

- **Node.js**: v18+ or v20+ (`npm` included)
- **Java Development Kit (JDK)**: JDK 17 (for React Native 0.76 / Android Gradle Plugin 8)
- **Android SDK**: API Level 34/35 + Platform Tools (`adb`) for native APK builds
- **Expo CLI**: Included via `npx expo`

---

## 3. Environment & API Configuration

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env`:

```ini
PORT=4000
NODE_ENV=development
JWT_SECRET=replace_with_a_strong_random_secret_min_32_chars

# Optional CORS origins (comma-separated)
ALLOWED_ORIGINS=http://localhost:8081,http://localhost:19006

# Google Gemini Flash (AI Safety Assistant)
# Key: https://aistudio.google.com/app/apikey
GEMINI_API_KEY=your_gemini_api_key_here

# AssemblyAI Speech-to-Text (Audio Scanner)
# Key: https://www.assemblyai.com/
ASSEMBLYAI_API_KEY=your_assemblyai_api_key_here
STT_PROVIDER=assemblyai

# Optional MuRIL ML Microservice (/predict endpoint)
USE_ML_MODEL=false
ML_API_BASE_URL=
```

### Frontend (`.env`)
Copy `.env.example` to `.env`:

```ini
# Set for physical Android devices or production API servers.
# Defaults automatically:
# - Web: http://localhost:4000/api
# - Android Emulator: http://10.0.2.2:4000/api
EXPO_PUBLIC_API_URL=http://localhost:4000/api

# Optional hosted MuRIL NLP inference service URL
EXPO_PUBLIC_ML_API_URL=
```

> **Security Notice**: Never commit real `.env` files, JWT secrets, or API keys to version control.

---

## 4. Installation Instructions

```bash
# Install Node dependencies (frontend + server packages)
npm install
```

Check backend dependencies are installed (root `package.json` includes `express`, `cors`, `jsonwebtoken`, `multer`, `tesseract.js`, `dotenv`, `tsx`).

---

## 5. Starting the Backend Server

```bash
npm run server
# or:
node server/index.js
```

Verify server health:
```bash
curl http://localhost:4000/api/health
```

### Core Backend Endpoints

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register account (`scrypt` salted hash + JWT) |
| `POST` | `/api/auth/login` | Public | Verify password & issue JWT |
| `POST` | `/api/auth/otp/send` | Public | Generate hashed 6-digit OTP |
| `POST` | `/api/auth/otp/verify` | Public | Verify OTP & issue JWT |
| `POST` | `/api/auth/guest` | Public | Issue guest JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Fetch authenticated user profile |
| `POST` | `/api/scan/text` | Optional Auth | Multilingual scam & manipulation analysis |
| `POST` | `/api/scan/link` | Optional Auth | Phishing, shortener, Punycode & spoof URL inspection |
| `POST` | `/api/scan/image` | Optional Auth | Tesseract.js OCR + scam analysis |
| `POST` | `/api/scan/audio` | Optional Auth | Asynchronous audio job + AssemblyAI STT + NLP |
| `GET` | `/api/scan/job/:jobId` | Public | Poll async audio/image job status |
| `GET` | `/api/scans` | Registered JWT | List authenticated user's scan history |
| `GET` / `DELETE` | `/api/scan/:id` | Registered JWT | Retrieve or delete user-owned scan |
| `POST` / `GET` / `DELETE` | `/api/evidence` | Registered JWT | Store (SHA-256 deduplicated), list, or delete evidence |
| `GET` | `/api/storage/file/:ref` | Registered JWT + Sig | Secure signed evidence file retrieval |
| `POST` | `/api/lookup/phone` | Public | Community phone fraud lookup |
| `POST` | `/api/lookup/upi` | Public | Community UPI fraud handle lookup |
| `POST` | `/api/reports` | Registered JWT | Submit community phone or UPI scam report |
| `POST` | `/api/assistant/chat` | Optional Auth | Google Gemini Flash AI safety guidance |
| `GET` / `DELETE` | `/api/assistant/history` | Registered JWT | Read or clear user assistant history |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/family` | Registered JWT | Manage Family Circle members & threat broadcasts |

---

## 6. Starting the Frontend

### Web Preview
```bash
npm run web
```

### Expo Metro (Android Emulator / Device via Expo Go or Dev Client)
```bash
npx expo start
```

### TypeScript Verification
```bash
npm run typecheck
```

---

## 7. Building the Android Application

### Debug APK
```bash
cd android
./gradlew.bat assembleDebug
# Windows CMD/PowerShell: .\gradlew.bat assembleDebug
```
Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

### Release APK / AAB
Configure a release keystore in `android/app/build.gradle` (via environment variables/gradle properties, never committed), then run:
```bash
cd android
./gradlew.bat assembleRelease
# Or App Bundle:
./gradlew.bat bundleRelease
```

### Install on Physical Device & Enable Notification Monitoring
1. Connect phone via USB with USB Debugging enabled:
   ```bash
   adb install -r android/app/build/outputs/apk/debug/app-debug.apk
   ```
2. Open **Suraksha AI** -> **Settings** -> **Automatic Protection**.
3. Tap **Grant Access** and enable **Suraksha AI** under Android *Notification Access*.
4. On Android 13+, grant Notification permission so real-time alerts appear in the system tray.

---

## 8. Deployment Guidelines

1. Set `NODE_ENV=production`, a strong `JWT_SECRET` (32+ chars), and restrict `ALLOWED_ORIGINS` to your production domain(s).
2. Terminate TLS/HTTPS in front of the Express backend (`https://api.yourdomain.com`) and configure `EXPO_PUBLIC_API_URL=https://api.yourdomain.com/api` before building release APKs.
3. Persist `data/suraksha_db.json` and `storage_vault/` on durable storage volumes with restricted filesystem permissions.
4. Keep `GEMINI_API_KEY`, `ASSEMBLYAI_API_KEY`, and `JWT_SECRET` strictly in server environment variables — never bundle secrets into frontend code.

---

## 9. Testing Guide

- **TypeScript Static Check**: `npm run typecheck`
- **Backend & AI Integration Verification**: Start `node server/index.js` and verify `/api/health`, authentication guards (`401`/`403`), multilingual scanning across all 8 scam categories & 7 languages, phishing URL rules, Tesseract OCR image upload, audio upload error handling, phone/UPI lookup + reporting, SHA-256 evidence deduplication, Family Circle CRUD, and Gemini Flash assistant chat.
- **Offline Fallback Test**: Disconnect backend or toggle Airplane Mode and scan suspicious Hindi/English/Gujarati/Bengali/Tamil messages; verify results are tagged as offline heuristic analysis (`offline_heuristic`) and cloud-only services report unavailability honestly.

---

## 10. Cloud-First Update Architecture (Avoid Rebuilding APK for Routine Updates)

SURAKSHA AI separates updates into three independent layers:

| Layer | What Changes | Delivery Mechanism | Requires APK Reinstall? |
|---|---|---|---|
| **Layer A — Cloud Backend** | Auth, DB, AI Assistant prompts/KB, Scam Intelligence advisories, OCR/STT providers, Risk rules, Remote Config (`GET /api/config/remote`) | Auto-deploy via `render.yaml` on push to `master` | **No** |
| **Layer B — Expo OTA (`expo-updates`)** | Compatible React Native UI, screens, navigation, JS bug fixes, scanner UI | `eas update --branch production --message "..."` (or GitHub workflow `ota-update.yml`) | **No** |
| **Layer C — Native Android** | Kotlin files (`SurakshaNotificationListenerService.kt`, `OnnxScamClassifier.kt`), `AndroidManifest.xml`, native permissions, native packages | `eas build --platform android --profile production` (or `android-release.yml`) | **Yes** |

### Publishing & Rollback for OTA Updates
```bash
# 1. Validate TypeScript before publishing
npm run typecheck

# 2. Publish to preview channel first for validation
eas update --branch preview --message "Verify UI/JS fix"

# 3. Promote to production channel (runtimeVersion: 1.0.0)
eas update --branch production --message "Production UI/JS update"

# 4. Roll back a faulty OTA update if needed
eas update:rollback --branch production
```

### GitHub CI/CD Workflows (`.github/workflows/`)
- `backend-ci.yml`: Syntax & detection/assistant smoke checks on backend pushes/PRs.
- `frontend-ci.yml`: TypeScript check & frontend secret scan on frontend pushes/PRs.
- `ota-update.yml`: Manual `workflow_dispatch` OTA publisher (requires `EXPO_TOKEN` secret & `EXPO_PUBLIC_API_URL` repo variable).
- `android-release.yml`: Manual `workflow_dispatch` native EAS APK/AAB builder.

### Production Database Note
The backend currently persists data to `data/suraksha_db.json`. For durable multi-deploy persistence on Render's free tier, attach a persistent disk or migrate `server/db/database.js` to MongoDB Atlas (`MONGODB_URI`).
