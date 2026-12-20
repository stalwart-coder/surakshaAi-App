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
 * Normalizes raw Kotlin threat JSON into a strongly-typed SecurityAlert
 */
export function normalizeNativeThreat(raw: any): SecurityAlert {
  if (!raw) {
    return {
      id: `threat_${Date.now()}`,
      title: 'Scam Threat Alert',
      category: 'Automatic Scam Detection',
      riskLevel: 'HIGH',
      summary: 'A suspicious message was intercepted and flagged.',
      timestamp: 'Just now',
      sourceType: 'TEXT',
      isRead: false,
      isReported: false,
      evidenceSaved: false,
    };
  }

  const sourceApp = raw.source || raw.sourceName || 'WhatsApp';
  const sender = raw.sender || raw.sourceName || 'Unknown Contact';
  const scamCat = raw.scamCategory || raw.category || 'Suspicious Threat';
  const expl = raw.explanation || raw.summary || 'Detected suspicious message keywords.';
  const risk = (raw.riskLevel || 'HIGH') as any;
  const inputMessage = raw.inputContent || raw.message || expl;

  return {
    ...raw,
    id: raw.id || `threat_${Date.now()}`,
    title: raw.title || `${sourceApp} — ${sender}`,
    category: scamCat,
    riskLevel: risk,
    summary: expl,
    timestamp: raw.timestamp || 'Just now',
    sourceType: (raw.inputType || raw.sourceType || 'TEXT') as any,
    isRead: raw.isRead ?? false,
    isReported: raw.isReported ?? false,
    evidenceSaved: raw.evidenceSaved ?? false,
    sourceName: sender,
    inputContent: inputMessage,
    analysisResult: raw.analysisResult || {
      id: raw.id || `analysis_${Date.now()}`,
      timestamp: raw.timestamp || 'Just now',
      type: 'TEXT',
      inputContent: inputMessage,
      riskScore: raw.riskScore || (risk === 'CRITICAL' ? 95 : risk === 'HIGH' ? 85 : 65),
      riskLevel: risk,
      scamCategory: scamCat,
      categoryDescription: expl,
      isScam: true,
      detectedLanguages: [],
      manipulationTactics: [],
      reasons: [],
      immediateAction: raw.immediateAction || 'Do not click links or share credentials.',
      stepByStepPlaybook: [
        'Do not forward or reply to this message.',
        'Never share OTP or UPI PIN.',
        'Verify via official channels only.',
      ],
      safeToRespond: false,
      explanation: expl,
    },
  };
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
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeNativeThreat);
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
  backendUrl?: string;
  authToken?: string;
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
        const rawThreat = JSON.parse(event.threatJson);
        const normalized = normalizeNativeThreat(rawThreat);
        callback(normalized);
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

