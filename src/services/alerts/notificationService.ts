/**
 * Suraksha AI — Notification Service
 * Manages Android notification channels and posting of local scam alerts.
 * Uses expo-notifications for real on-device push notifications.
 */
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Configure foreground notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export const NOTIFICATION_CHANNELS = {
  CRITICAL: "suraksha_critical",
  HIGH: "suraksha_high",
  MEDIUM: "suraksha_medium",
  SYSTEM: "suraksha_system",
};

export async function setupNotificationChannels() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.CRITICAL, {
    name: "Critical Scam Alerts",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#DC2626",
    sound: "default",
    enableVibrate: true,
    enableLights: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: true,
  });
  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.HIGH, {
    name: "High Risk Warnings",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 100, 200],
    sound: "default",
    enableVibrate: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.MEDIUM, {
    name: "Suspicious Content",
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: "default",
  });
  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.SYSTEM, {
    name: "Suraksha AI System",
    importance: Notifications.AndroidImportance.LOW,
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === "granted") return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

export interface ScamNotificationPayload {
  source: "SMS" | "WhatsApp" | "Telegram" | "Call" | "Clipboard" | "Audio";
  riskLevel: "CRITICAL" | "HIGH" | "SUSPICIOUS";
  scamCategory: string;
  summary: string;
  scanId?: string;
  immediateAction?: string;
}

/** Posts a scam alert notification to the Android notification tray. */
export async function postScamNotification(payload: ScamNotificationPayload): Promise<string | null> {
  const hasPermission = await requestNotificationPermission();
  if (!hasPermission) return null;

  const channelId =
    payload.riskLevel === "CRITICAL"
      ? NOTIFICATION_CHANNELS.CRITICAL
      : payload.riskLevel === "HIGH"
      ? NOTIFICATION_CHANNELS.HIGH
      : NOTIFICATION_CHANNELS.MEDIUM;

  const riskPrefix =
    payload.riskLevel === "CRITICAL"
      ? "Critical Risk"
      : payload.riskLevel === "HIGH"
      ? "High Risk"
      : "Suspicious";

  const title = `${riskPrefix} — ${payload.source}`;
  const body = payload.summary.length > 120 ? payload.summary.slice(0, 117) + "..." : payload.summary;

  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: {
        type: "SCAM_ALERT",
        scanId: payload.scanId,
        riskLevel: payload.riskLevel,
        source: payload.source,
        immediateAction: payload.immediateAction,
      },
      priority: payload.riskLevel === "CRITICAL"
        ? Notifications.AndroidNotificationPriority.MAX
        : Notifications.AndroidNotificationPriority.HIGH,
      color: payload.riskLevel === "CRITICAL" ? "#FF0000" : "#FF6B00",
      ...(Platform.OS === "android" && { channelId }),
    },
    trigger: null, // fire immediately
  });

  return id;
}

/** Posts a simple system status notification (e.g., "Protection Active") */
export async function postSystemNotification(title: string, body: string): Promise<void> {
  const hasPermission = await requestNotificationPermission();
  if (!hasPermission) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: { type: "SYSTEM" },
      ...(Platform.OS === "android" && { channelId: NOTIFICATION_CHANNELS.SYSTEM }),
    },
    trigger: null,
  });
}
