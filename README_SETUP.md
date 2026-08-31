# Suraksha AI — Complete Setup Guide

## Quick Answer: Where to update the ML API URL

**Every time you restart your Google Colab session**, update this one file:

```
src/constants/config.ts
```

Change line 1 to the new Colab URL:

```typescript
export const ML_API_BASE_URL = "https://YOUR-NEW-COLAB-URL.prod.colab.dev";
export const USE_ML_MODEL = true;
```

If the API is offline, the app automatically falls back to offline heuristic analysis.

---

## System Requirements

| Tool | Required Version | Install |
|------|-----------------|---------|
| Node.js | 18+ | https://nodejs.org |
| npm | 9+ | Included with Node |
| EAS CLI | Latest | `npm install -g eas-cli` |
| Expo account | Free | https://expo.dev/signup |

---

## Step 1: Install Dependencies

```powershell
cd "d:\projects\suraksha ai app"
npm install
```

---

## Step 2: Configure Environment

### 2a. Set ML API URL (required every Colab restart)

Edit `src/constants/config.ts`:

```typescript
export const ML_API_BASE_URL = "https://YOUR-COLAB-URL.prod.colab.dev";
export const USE_ML_MODEL = true;
```

### 2b. (Optional) Run backend server locally

```powershell
npm run server
# Runs Express backend on http://localhost:4000
```

---

## Step 3: Run in Development (Expo Go)

```powershell
npm start
# Scan the QR code with Expo Go app on your Android phone
```

> NOTE: SMS auto-detection, background tasks, and native permissions only work in a built APK — not in Expo Go preview.

---

## Step 4: Build Debug APK (EAS Cloud — Recommended)

### 4a. Login to Expo

```powershell
npx eas login
# Enter your Expo account credentials
```

### 4b. Build debug APK (no signing needed)

```powershell
npx eas build --platform android --profile preview
```

This builds a `.apk` file on Expo servers (~10-15 minutes).
Download link appears in terminal when done.

### 4c. Install on phone

```
Transfer the .apk to your Android phone
Enable "Install from unknown sources" in Android Settings
Tap the .apk to install
```

---

## Step 5: Build Release APK (Signed)

### 5a. Generate keystore (run once, save the files!)

```powershell
keytool -genkeypair -v -storetype PKCS12 `
  -keystore suraksha-release-key.p12 `
  -alias suraksha-key `
  -keyalg RSA -keysize 2048 -validity 10000 `
  -storepass YOUR_PASSWORD -keypass YOUR_PASSWORD `
  -dname "CN=Suraksha AI, OU=App, O=Suraksha, L=Mumbai, S=MH, C=IN"
```

### 5b. Configure EAS credentials

```powershell
npx eas credentials
# Select Android > Production > Upload keystore
# Follow prompts to upload your .p12 file
```

### 5c. Build signed APK

```powershell
# For APK (install directly):
npx eas build --platform android --profile preview

# For AAB (Google Play Store upload):
npx eas build --platform android --profile production
```

---

## Step 6: Replace App Icon

Replace these files with your own images (must match exact sizes):

| File | Size | Use |
|------|------|-----|
| `assets/icon.png` | 1024x1024 px | Main app icon |
| `assets/adaptive-icon.png` | 1024x1024 px | Android adaptive icon foreground |
| `assets/splash.png` | 1284x2778 px | Splash/loading screen |
| `assets/favicon.png` | 48x48 px | Web favicon |

After replacing, rebuild with EAS.

---

## Step 7: Automatic Protection Features

### What works after APK install:

| Feature | Status | Notes |
|---------|--------|-------|
| Clipboard scam detection | ✅ Works | Checks clipboard when app opens |
| SMS inbox scanner | ✅ Works | Scans every ~15 min (requires READ_SMS permission) |
| Local notifications | ✅ Works | Scam alerts appear in Android notification tray |
| Audio file share | ✅ Works | Share audio from WhatsApp → Suraksha AI |
| Live Call Guard | ✅ Works | Uses microphone (put call on speaker first) |
| WhatsApp notification reading | ⚠️ Setup required | Must grant Notification Access in Android Settings |
| Telegram notification reading | ⚠️ Setup required | Same as WhatsApp |
| Real-time incoming SMS | ⚠️ Phase 2 | Needs bare workflow + native module |

### Granting permissions after install:

1. Open app → tap **Hub** tab → **Automatic Protection**
2. Enable **SMS Scanner** → grant SMS permission
3. Tap **Open Notification Access Settings** for WhatsApp/Telegram
4. Enable **Live Call Guard** → grant microphone permission

---

## Testing Checklist

### Test 1: Clipboard Detection
1. Copy: `"Aapka SBI account block ho jayega turant KYC update karein"`
2. Open Suraksha AI
3. Expected: Yellow banner appears asking to analyze

### Test 2: SMS Scanner
1. Send yourself an SMS: `"Your bank account will be blocked. Update KYC immediately: bit.ly/xyz"`
2. Open Suraksha AI
3. Expected: SMS scanner runs and flags HIGH risk

### Test 3: Scam Message Manual Scan
1. Tap Scan tab
2. Paste: `"Aapka SBI account block ho jayega turant KYC update karein"`
3. Expected: HIGH risk, `🤖 AI Model (MuRIL)` badge (when Colab is running)

### Test 4: Offline Mode
1. Disable internet
2. Run same scan
3. Expected: `⚡ Offline Mode` badge with heuristic result

### Test 5: Live Call Guard
1. Settings → Automatic Protection → Enable Live Call Guard
2. Tap the guard icon in the app
3. Say: "You are under digital arrest. Transfer 50000 immediately."
4. Expected: CRITICAL alert fires

### Test 6: WhatsApp Share
1. In WhatsApp, long-press a suspicious voice note
2. Share → Suraksha AI
3. Expected: Automatic transcription + analysis

---

## Troubleshooting

### "404 Not Found" on ML API
Your Colab session expired. Restart Colab and update `src/constants/config.ts`.

### SMS scanner not detecting messages
- Check SMS permission is granted: Settings → Apps → Suraksha AI → Permissions → SMS
- Background fetch runs every ~15 minutes minimum (Android enforced)

### Notification not appearing
- Check notification permission: Settings → Apps → Suraksha AI → Notifications → Enable
- Make sure notification channels are not muted

### Build fails with "Credentials not found"
```powershell
npx eas credentials --platform android
# Select: Set up new credentials
```

### App crashes on launch
Check for errors in Expo logs:
```powershell
npx expo start
# Press 'a' for Android, check the console output
```

### TypeScript errors
```powershell
npx tsc --noEmit
```

---

## Environment Variables

| Variable | Where | Description |
|----------|-------|-------------|
| `ML_API_BASE_URL` | `src/constants/config.ts` | Colab ML API URL |
| `USE_ML_MODEL` | `src/constants/config.ts` | Enable/disable ML (true/false) |
| `ML_API_BASE_URL` | `server/.env` | Backend server ML API URL |

---

## Project Structure

```
suraksha ai app/
├── src/
│   ├── constants/
│   │   └── config.ts           ← UPDATE ML_API_BASE_URL HERE
│   ├── services/
│   │   ├── mlNLP.ts            ← ML API + heuristic fallback
│   │   ├── alerts/
│   │   │   ├── notificationService.ts   ← Android notifications
│   │   │   └── threatAlertManager.ts    ← Central detection hub
│   │   ├── monitoring/
│   │   │   ├── smsMonitor.ts            ← SMS inbox scanner
│   │   │   ├── clipboardMonitor.ts      ← Clipboard watcher
│   │   │   └── notificationListenerGuide.ts ← WhatsApp/Telegram guide
│   │   ├── scanner/
│   │   │   └── preFilter.ts             ← Local keyword filter
│   │   └── audio/
│   │       └── callGuardService.ts      ← Live Call Guard
│   ├── tasks/
│   │   └── smsBackgroundTask.ts         ← Background SMS scanning
│   └── screens/
│       ├── AutoProtectionScreen.tsx     ← Automatic protection settings
│       └── PermissionOnboardingScreen.tsx ← First-time permission setup
├── app.json                    ← Permissions + plugins + intent filters
├── eas.json                    ← EAS build profiles
└── README_SETUP.md             ← This file
```
