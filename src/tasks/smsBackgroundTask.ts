/**
 * Suraksha AI — Background SMS Task
 * Uses expo-background-fetch + expo-task-manager to run SMS scans
 * periodically even when the app is in background.
 *
 * Android minimum interval: ~15 minutes (enforced by OS).
 */
import * as BackgroundFetch from "expo-background-fetch";
import * as TaskManager from "expo-task-manager";
import { runSmsScanCycle } from "../services/monitoring/smsMonitor";

export const SMS_BACKGROUND_TASK = "SURAKSHA_SMS_BACKGROUND_TASK";

/** Define the task (must be called at module level, before app starts) */
TaskManager.defineTask(SMS_BACKGROUND_TASK, async () => {
  try {
    const count = await runSmsScanCycle(undefined, false);
    console.log(`[SmsBackgroundTask] Scanned SMS, alerts created: ${count}`);
    return count > 0
      ? BackgroundFetch.BackgroundFetchResult.NewData
      : BackgroundFetch.BackgroundFetchResult.NoData;
  } catch (e) {
    console.error("[SmsBackgroundTask] Error:", e);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

/** Register the background task — call once during app initialization */
export async function registerSmsBackgroundTask(): Promise<void> {
  try {
    const status = await BackgroundFetch.getStatusAsync();
    if (
      status === BackgroundFetch.BackgroundFetchStatus.Restricted ||
      status === BackgroundFetch.BackgroundFetchStatus.Denied
    ) {
      console.warn("[SmsBackgroundTask] Background fetch not available on this device.");
      return;
    }

    const isRegistered = await TaskManager.isTaskRegisteredAsync(SMS_BACKGROUND_TASK);
    if (!isRegistered) {
      await BackgroundFetch.registerTaskAsync(SMS_BACKGROUND_TASK, {
        minimumInterval: 15 * 60, // 15 minutes (minimum Android allows)
        stopOnTerminate: false, // keep running after app is killed
        startOnBoot: true, // restart on phone reboot
      });
      console.log("[SmsBackgroundTask] Registered successfully.");
    }
  } catch (e) {
    console.warn("[SmsBackgroundTask] Registration failed:", e);
  }
}

/** Unregister background task (called when user disables SMS protection) */
export async function unregisterSmsBackgroundTask(): Promise<void> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(SMS_BACKGROUND_TASK);
    if (isRegistered) {
      await BackgroundFetch.unregisterTaskAsync(SMS_BACKGROUND_TASK);
      console.log("[SmsBackgroundTask] Unregistered.");
    }
  } catch (e) {
    console.warn("[SmsBackgroundTask] Unregister failed:", e);
  }
}
