# Suraksha AI — Offline Multilingual AI Architecture & Verification Report

## 1. Three-Layer Offline Architecture

```
React Native / Native Android Notification / Share Intent
                         │
                         ▼
       ┌────────────────────────────────────┐
       │  Layer A: On-Device ML Classifiers │
       │  • Android Kotlin: ONNX Runtime    │
       │    (SurakshaMiniTransformer-INT8,  │
       │     1.19 MB in assets/models/)     │
       │  • Portable Fallback: CharWB(3-4)  │
       │    TF-IDF Linear (173 KB JSON)     │
       └─────────────────┬──────────────────┘
                         │ scamProbability, inferenceMs
                         ▼
       ┌────────────────────────────────────┐
       │  Layer B: SurakshaNLP™ Heuristics  │
       │  • 8 Indian Scam Categories        │
       │  • 7 Languages + Gujlish rules     │
       │  • 7 Psychological Tactics         │
       │  • Entities (URLs / Phones / UPIs) │
       │  • Phishing URL Inspector          │
       │  • Anti-False-Positive OTP/Delivery│
       └─────────────────┬──────────────────┘
                         │ riskScore, tactics, safeGuards
                         ▼
       ┌────────────────────────────────────┐
       │  Layer C: Calibrated Decision      │
       │  • Classification: SCAM / SPAM /   │
       │    LEGITIMATE / UNCERTAIN          │
       │  • Source Tag: ON-DEVICE ML /      │
       │    HEURISTIC / HYBRID              │
       │  • Explanation & 1930 Playbook     │
       └────────────────────────────────────┘
```

### Offline vs Online Boundary
- **Works Offline / in Airplane Mode (Zero Network)**:
  - Multilingual text & notification classification (`SurakshaMiniTransformer-INT8` ONNX on Android; `CharWB(3-4)` TF-IDF + `SurakshaNLP` everywhere).
  - Phishing URL inspection (`linkAnalyzer.ts`).
  - Language detection, entity extraction, psychological manipulation radar, offline scan history (`AsyncStorage`), local Evidence Vault (`AsyncStorage` SHA-256 deduplicated), App Lock (`SHA-256`), and SOS Emergency Protocol (`1930`).
- **Requires Active Internet / Backend**:
  - **AI Safety Assistant** (`POST /api/assistant/chat` via Google Gemini Flash; falls back clearly to basic keyword rules when offline).
  - **Audio / Voice Note STT** (`POST /api/scan/audio` via AssemblyAI speech-to-text — honest offline error shown; no fake transcripts).
  - **Community Phone / UPI Lookups & Cloud Evidence Sync** (requires backend `data/suraksha_db.json`).
  - *Note on Screenshot OCR*: Uses server-side `Tesseract.js` by default; offline image scanning prompts for manual text entry cleanly.

---

## 2. Offline Verification Results (Actual Observed Runs)

### A. 21-Case Classification & Multilingual Offline Matrix (`test_offline_ai_matrix.ts`)
- **Result**: **21 / 21 PASS** (`p50 = 0.50 ms`, `p95 = 3.03 ms` in offline TypeScript runtime)
- Covered Digital Arrest, Bank KYC, Electricity Disconnection, Courier/Customs, Lottery, Task/Job Scam, UPI Fraud, OTP Theft, Legitimate OTP (`score=1`, `LEGITIMATE`), Genuine Payment (`score=9`, `LEGITIMATE`), Genuine Bank Alert (`score=26`, `LEGITIMATE`), Normal Personal Chat (`score=5`, `LEGITIMATE`), Legitimate Promotional (`score=11`, `LEGITIMATE`), Ambiguous Message, and all 7 languages + mixed-language code-mixing.
- **Gujlish Transparency**: Pure ML (`mlProb = 0.454`) appropriately flagged uncertainty while Layer B `SurakshaNLP` rules elevated the combined hybrid classification to `SCAM (85%)`.

### B. Zero-Network / Simulated Airplane-Mode Browser E2E (`run_offline_e2e.mjs`)
- Verified with **no backend running** on port `4000` and all external requests blocked via CDP:
  - Scam classification (`HYBRID • SCAM`, `CRITICAL`, `Digital Arrest`): **PASS**
  - Legitimate OTP verification (`HYBRID • LEGITIMATE`, `SAFE`): **PASS**
  - Simulated app restart (`location.reload()`) + mixed-language scan while offline: **PASS**
  - External network requests attempted during scans: **`0`**
  - JS runtime exceptions & console errors: **`0`**

### C. Native Android Hardware & Build Status
- Added [`OnnxScamClassifier.kt`](file:///d:/projects/suraksha%20ai%20app/android/app/src/main/java/com/suraksha/ai/OnnxScamClassifier.kt), [`SurakshaOnnxModule.kt`](file:///d:/projects/suraksha%20ai%20app/android/app/src/main/java/com/suraksha/ai/SurakshaOnnxModule.kt), registered in [`SurakshaNotificationPackage.kt`](file:///d:/projects/suraksha%20ai%20app/android/app/src/main/java/com/suraksha/ai/SurakshaNotificationPackage.kt), wired into [`SurakshaNotificationListenerService.kt`](file:///d:/projects/suraksha%20ai%20app/android/app/src/main/java/com/suraksha/ai/SurakshaNotificationListenerService.kt), with `com.microsoft.onnxruntime:onnxruntime-android:1.20.0` in [`android/app/build.gradle`](file:///d:/projects/suraksha%20ai%20app/android/app/build.gradle) and packaged assets under `android/app/src/main/assets/models/suraksha_offline_v1/` (`1.29 MB` total).
- **Android Build Constraint**: On this Windows build host, `ANDROID_HOME` / Android SDK is not installed (`gradlew.bat assembleDebug` stops at `SDK location not found`). Consequently, live APK compilation and physical-device `adb` Airplane Mode testing of `com.microsoft.onnxruntime:onnxruntime-android` must be run once Android SDK 34/35 is configured (`cd android && ./gradlew.bat assembleDebug`).
