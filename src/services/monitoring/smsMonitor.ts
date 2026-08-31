/**
 * Suraksha AI — SMS Monitor
 * Reads SMS inbox periodically to detect scam messages.
 *
 * IMPLEMENTATION NOTE:
 * Expo Managed workflow provides expo-sms for SENDING SMS only.
 * For READING SMS inbox on Android, we use the React Native PermissionsAndroid API.
 * True real-time incoming SMS interception (BroadcastReceiver) requires a bare workflow
 * with a custom native module — see docs/PHASE2_NATIVE.md for that path.
 *
 * Current mode: Periodic inbox scan via background task (every ~15 minutes).
 */
import { Platform, PermissionsAndroid } from "react-native";
import { surakshaStorage, STORAGE_KEYS } from "../storage/asyncStorage";
import { processThreatEvent } from "../alerts/threatAlertManager";
import { SecurityAlert, AnalysisResult } from "../../types/security";

const SMS_LOOKBACK_HOURS = 1; // check messages from last hour only

export interface SmsMessage {
  id: string;
  body: string;
  address: string; // sender number
  date: number; // Unix ms
}

/** Request READ_SMS permission */
export async function requestSmsPermission(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.READ_SMS,
      {
        title: "SMS Protection",
        message:
          "Suraksha AI needs access to read your SMS inbox to automatically detect scam messages. No messages are stored without your consent.",
        buttonPositive: "Allow",
        buttonNegative: "Not Now",
      }
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

/** Check if READ_SMS permission is currently granted */
export async function checkSmsPermission(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    return await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
  } catch {
    return false;
  }
}

/**
 * Read recent SMS messages from Android inbox.
 * Uses React Native's native module bridge.
 * Returns empty array if permission denied or platform unsupported.
 */
export async function readRecentSms(): Promise<SmsMessage[]> {
  const hasPermission = await checkSmsPermission();
  if (!hasPermission) return [];

  try {
    // Dynamic import to avoid crash on iOS/web
    const { NativeModules } = require("react-native");
    const SmsAndroid = NativeModules.SmsAndroid;

    if (!SmsAndroid) {
      // Fallback: return empty — native module not available in Expo managed
      return [];
    }

    return new Promise((resolve) => {
      const cutoff = Date.now() - SMS_LOOKBACK_HOURS * 60 * 60 * 1000;
      SmsAndroid.list(
        JSON.stringify({ box: "inbox", minDate: cutoff, maxCount: 50 }),
        (fail: string) => {
          console.warn("[SmsMonitor] Read failed:", fail);
          resolve([]);
        },
        (_count: number, smsList: string) => {
          try {
            const list: SmsMessage[] = JSON.parse(smsList);
            resolve(list);
          } catch {
            resolve([]);
          }
        }
      );
    });
  } catch {
    return [];
  }
}

/**
 * Main SMS scan cycle — called by background task or active interval.
 * Reads new messages since last check and analyzes suspicious ones.
 */
export async function runSmsScanCycle(
  onNewAlert?: (alert: SecurityAlert, result: AnalysisResult) => void,
  alwaysAnalyze = false
): Promise<number> {
  const hasPermission = await checkSmsPermission();
  if (!hasPermission) return 0;

  // Get last checked timestamp (default to last 2 hours so recent SMS aren't missed)
  const lastCheckedStr = await surakshaStorage.getString(STORAGE_KEYS.SMS_LAST_CHECKED);
  const lastChecked = lastCheckedStr ? parseInt(lastCheckedStr) : Date.now() - 2 * 60 * 60 * 1000;

  // Read SMS
  const messages = await readRecentSms();
  if (messages.length === 0) {
    await surakshaStorage.setString(STORAGE_KEYS.SMS_LAST_CHECKED, Date.now().toString());
    return 0;
  }

  // Filter only new messages since last check
  const newMessages = messages.filter((m) => m.date > lastChecked);

  let alertsCreated = 0;

  for (const msg of newMessages) {
    if (!msg.body || msg.body.trim().length < 5) continue;
    const result = await processThreatEvent(
      { source: "SMS", text: msg.body, timestamp: msg.date, senderHint: msg.address },
      { alwaysAnalyze, scanType: "TEXT", onNewAlert }
    );
    if (result) alertsCreated++;
    // Throttle: small delay between API calls
    await new Promise((r) => setTimeout(r, 400));
  }

  await surakshaStorage.setString(STORAGE_KEYS.SMS_LAST_CHECKED, Date.now().toString());
  return alertsCreated;
}

/**
 * Manually test scan an incoming SMS text string immediately
 */
export async function testScanSmsMessage(
  text: string,
  sender = "+91 98200 00000",
  onNewAlert?: (alert: SecurityAlert, result: AnalysisResult) => void
): Promise<AnalysisResult | null> {
  const res = await processThreatEvent(
    { source: "SMS", text, timestamp: Date.now(), senderHint: sender },
    { alwaysAnalyze: true, scanType: "TEXT", onNewAlert }
  );
  return res ? res.result : null;
}
