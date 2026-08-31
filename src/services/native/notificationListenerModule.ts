/**
 * Suraksha AI — Native Notification Listener Bridge (TypeScript)
 *
 * Direct communication bridge with Kotlin SurakshaNotificationModule and
 * SurakshaNotificationListenerService.
 */
import { NativeModules, NativeEventEmitter, Platform } from "react-native";
import { SecurityAlert } from "../../types/security";

const { SurakshaNotificationModule } = NativeModules;

export interface SharedIncomingContent {
  type: 'TEXT' | 'LINK' | 'IMAGE' | 'AUDIO';
  text?: string;
  url?: string;
  uri?: string;
  fileName?: string;
  mimeType?: string;
}

export interface NativeDiagnostics {
  isServiceConnected: boolean;
  isPermissionGranted: boolean;
  whatsappEnabled: boolean;
  telegramEnabled: boolean;
  smsEnabled: boolean;
  analyzeAll: boolean;
  saveHistory: boolean;
  showNotifications: boolean;
  lastNotificationTimestamp: number;
  lastAnalysisTimestamp: number;
  lastThreatId: string;
  lastRisk: string;
  lastCategory: string;
  lastSource: string;
  totalThreatsBlocked: number;
  totalScansToday: number;
}

const eventEmitter =
  Platform.OS === "android" && SurakshaNotificationModule
    ? new NativeEventEmitter(SurakshaNotificationModule)
    : null;

/**
 * Checks if Notification Access permission is genuinely granted in Android Settings
 */
export async function isNotificationAccessGranted(): Promise<boolean> {
  if (Platform.OS !== "android" || !SurakshaNotificationModule) {
    return false;
  }
  try {
    return await SurakshaNotificationModule.isNotificationAccessGranted();
  } catch {
    return false;
  }
}

/**
 * Opens Android Notification Access Settings directly
 */
export async function openNotificationAccessSettings(): Promise<boolean> {
  if (Platform.OS !== "android" || !SurakshaNotificationModule) {
    return false;
  }
  try {
    return await SurakshaNotificationModule.openNotificationAccessSettings();
  } catch {
    return false;
  }
}

/**
 * Retrieves developer diagnostics metrics from the native service
 */
export async function getNativeDiagnostics(): Promise<NativeDiagnostics | null> {
  if (Platform.OS !== "android" || !SurakshaNotificationModule) {
    return null;
  }
  try {
    return await SurakshaNotificationModule.getDiagnostics();
  } catch {
    return null;
  }
}

/**
 * Retrieves stored threats captured by the native background service
 */
export async function getNativeStoredThreats(): Promise<SecurityAlert[]> {
  if (Platform.OS !== "android" || !SurakshaNotificationModule) {
    return [];
  }
  try {
    const rawJson = await SurakshaNotificationModule.getStoredThreats();
    if (!rawJson) return [];
    const parsed = JSON.parse(rawJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Clears stored threats in native SharedPreferences
 */
export async function clearNativeStoredThreats(): Promise<boolean> {
  if (Platform.OS !== "android" || !SurakshaNotificationModule) {
    return false;
  }
  try {
    return await SurakshaNotificationModule.clearStoredThreats();
  } catch {
    return false;
  }
}

/**
 * Syncs user protection toggle settings with the native background service
 */
export async function syncAutoProtectionSettings(settings: {
  whatsappProtection?: boolean;
  telegramProtection?: boolean;
  smsProtection?: boolean;
  smsAnalyzeAll?: boolean;
  saveHistory?: boolean;
  showNotifications?: boolean;
}): Promise<boolean> {
  if (Platform.OS !== "android" || !SurakshaNotificationModule) {
    return false;
  }
  try {
    return await SurakshaNotificationModule.updateAutoProtectionSettings(settings);
  } catch {
    return false;
  }
}

/**
 * Subscribes to real-time threat detection events from the native Android service
 */
export function subscribeToNativeThreats(
  callback: (threat: SecurityAlert) => void
): () => void {
  if (!eventEmitter) {
    return () => {};
  }

  const sub = eventEmitter.addListener("onThreatDetected", (event: { threatJson: string }) => {
    try {
      if (event?.threatJson) {
        const threat: SecurityAlert = JSON.parse(event.threatJson);
        callback(threat);
      }
    } catch {}
  });

  return () => {
    sub.remove();
  };
}

/**
 * Retrieves initial shared content that launched/resumed the app
 */
export async function getInitialSharedContent(): Promise<SharedIncomingContent | null> {
  if (Platform.OS !== 'android' || !SurakshaNotificationModule) {
    return null;
  }
  try {
    const data = await SurakshaNotificationModule.getInitialSharedContent();
    return data || null;
  } catch {
    return null;
  }
}

/**
 * Clears pending shared content after consumption
 */
export async function clearSharedContent(): Promise<boolean> {
  if (Platform.OS !== 'android' || !SurakshaNotificationModule) {
    return false;
  }
  try {
    return await SurakshaNotificationModule.clearSharedContent();
  } catch {
    return false;
  }
}

/**
 * Subscribes to real-time shared content events while app is open
 */
export function subscribeToSharedContent(
  callback: (shared: SharedIncomingContent) => void
): () => void {
  if (!eventEmitter) {
    return () => {};
  }

  const sub = eventEmitter.addListener('onSharedContentReceived', (data: SharedIncomingContent) => {
    if (data && data.type) {
      callback(data);
    }
  });

  return () => {
    sub.remove();
  };
}

