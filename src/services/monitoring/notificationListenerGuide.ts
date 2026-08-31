/**
 * Suraksha AI — Notification Listener Guide
 *
 * TECHNICAL REALITY:
 * Android's NotificationListenerService is a SYSTEM-LEVEL permission that requires:
 * 1. User manually grants access in Android Settings → Notification Access
 * 2. A native Android service (cannot be done in Expo Managed JS layer alone)
 *
 * WHAT THIS FILE DOES:
 * - Opens the correct Android Settings page so user can grant notification access
 * - Verifies whether notification access was granted
 * - Provides clear status to the UI
 *
 * PHASE 2 (Bare workflow): A native NotificationListenerService module would intercept
 * WhatsApp/Telegram notification text and route it here. For now, we guide the user
 * to the settings and show an honest status.
 *
 * WHAT WORKS NOW:
 * Users can still manually share WhatsApp/Telegram messages to Suraksha AI
 * via Android's native Share menu → Suraksha AI.
 */
import * as IntentLauncher from "expo-intent-launcher";
import { Platform } from "react-native";

/** Open Android Notification Access settings page */
export async function openNotificationAccessSettings(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await IntentLauncher.startActivityAsync(
      "android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"
    );
  } catch {
    // Fallback to general notification settings
    try {
      await IntentLauncher.startActivityAsync(
        IntentLauncher.ActivityAction.NOTIFICATION_SETTINGS
      );
    } catch {}
  }
}

/** Open Android App Notification Settings for Suraksha AI */
export async function openAppNotificationSettings(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await IntentLauncher.startActivityAsync(
      IntentLauncher.ActivityAction.APP_NOTIFICATION_SETTINGS,
      { extra: { "android.provider.extra.APP_PACKAGE": "com.suraksha.ai" } }
    );
  } catch {}
}

/**
 * Returns true if notification listener service permission is granted.
 * This requires a native module in the bare workflow.
 * In Expo Managed, we cannot reliably check this — returns null (unknown).
 */
export function checkNotificationListenerPermission(): boolean | null {
  // In Expo Managed, this native check is unavailable.
  // Returns null = unknown/not verifiable.
  // Phase 2 with bare workflow would use NativeModules.SurakshaNotifListener.isEnabled()
  return null;
}

/** Instructions displayed to user for each supported app */
export const NOTIFICATION_SETUP_GUIDE = {
  whatsapp: {
    name: "WhatsApp",
    packageId: "com.whatsapp",
    icon: "logo-whatsapp",
    steps: [
      "Tap 'Enable Notification Access' below",
      "Find 'Suraksha AI' in the list",
      "Toggle it ON",
      "Tap 'Allow' on the confirmation prompt",
    ],
    note: "Only visible notification text (sender + message preview) can be analyzed. Full encrypted chats are never accessible.",
  },
  telegram: {
    name: "Telegram",
    packageId: "org.telegram.messenger",
    icon: "paper-plane-outline",
    steps: [
      "Tap 'Enable Notification Access' below",
      "Find 'Suraksha AI' in the list",
      "Toggle it ON",
    ],
    note: "Only notification previews shown in your Android notification tray can be analyzed.",
  },
};
