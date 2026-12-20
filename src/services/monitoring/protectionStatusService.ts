/**
 * Suraksha AI — Real Device Protection Status Service
 *
 * Queries actual Android Notification Access, NotificationListenerService binding,
 * SMS & Microphone permissions, and saved user protection toggles to compute
 * an honest, non-hardcoded status.
 */
import { AppState, Platform } from 'react-native';
import {
  getNativeDiagnostics,
  isNotificationAccessGranted,
} from '../native/notificationListenerModule';
import { checkSmsPermission } from './smsMonitor';
import { checkMicrophonePermission } from '../audio/callGuardService';
import { surakshaStorage, STORAGE_KEYS } from '../storage/asyncStorage';

export type RealProtectionState =
  | 'ACTIVE_OPERATING'
  | 'PERMISSION_REQUIRED'
  | 'PERMISSION_GRANTED_DISABLED'
  | 'RESTRICTED_BY_ANDROID'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'ERROR';

export interface ProtectionSnapshot {
  state: RealProtectionState;
  label: string;
  headline: string;
  description: string;
  notificationAccessGranted: boolean;
  serviceConnected: boolean;
  smsPermissionGranted: boolean;
  microphoneGranted: boolean;
  togglesEnabled: {
    whatsapp: boolean;
    telegram: boolean;
    sms: boolean;
  };
  lastScanTimestamp: number;
  totalThreatsBlocked: number;
}

export async function getRealProtectionSnapshot(): Promise<ProtectionSnapshot> {
  if (Platform.OS !== 'android') {
    return {
      state: 'TEMPORARILY_UNAVAILABLE',
      label: 'Manual Mode',
      headline: 'Manual protection mode',
      description: 'Automatic Android notification screening is only supported on Android devices.',
      notificationAccessGranted: false,
      serviceConnected: false,
      smsPermissionGranted: false,
      microphoneGranted: await checkMicrophonePermission().catch(() => false),
      togglesEnabled: { whatsapp: false, telegram: false, sms: false },
      lastScanTimestamp: 0,
      totalThreatsBlocked: 0,
    };
  }

  try {
    const [notifGranted, diag, smsPerm, micPerm, savedSettings] = await Promise.all([
      isNotificationAccessGranted(),
      getNativeDiagnostics(),
      checkSmsPermission(),
      checkMicrophonePermission(),
      surakshaStorage.getItem<any>(STORAGE_KEYS.AUTO_SETTINGS),
    ]);

    const whatsappEnabled = savedSettings?.whatsappProtection ?? diag?.whatsappEnabled ?? true;
    const telegramEnabled = savedSettings?.telegramProtection ?? diag?.telegramEnabled ?? true;
    const smsEnabled = savedSettings?.smsProtection ?? diag?.smsEnabled ?? true;
    const anyToggleEnabled = Boolean(whatsappEnabled || telegramEnabled || smsEnabled);
    const serviceConnected = Boolean(diag?.isServiceConnected);
    const hasNotifAccess = Boolean(notifGranted || diag?.isPermissionGranted);

    let state: RealProtectionState;
    let label: string;
    let headline: string;
    let description: string;

    if (!hasNotifAccess) {
      state = 'PERMISSION_REQUIRED';
      label = 'Permission required';
      headline = 'Notification Access required';
      description =
        'Enable Notification Access in Android Settings so Suraksha AI can automatically check incoming SMS, WhatsApp, and Telegram alerts.';
    } else if (!anyToggleEnabled) {
      state = 'PERMISSION_GRANTED_DISABLED';
      label = 'Protection disabled';
      headline = 'Automatic checks turned off';
      description =
        'Permissions are granted, but all background notification channels are switched off. Enable at least one channel below.';
    } else if (!serviceConnected) {
      state = 'RESTRICTED_BY_ANDROID';
      label = 'Restricted by Android';
      headline = 'Background listener paused by Android';
      description =
        'Notification Access is granted, but Android has not bound the listener yet (or battery optimization paused it). Re-toggle Notification Access or disable battery restriction for Suraksha AI.';
    } else {
      state = 'ACTIVE_OPERATING';
      label = 'Protection active';
      headline = 'Active and operating';
      description =
        'On-device scam analysis is actively screening incoming SMS, WhatsApp, and Telegram notifications.';
    }

    return {
      state,
      label,
      headline,
      description,
      notificationAccessGranted: hasNotifAccess,
      serviceConnected,
      smsPermissionGranted: smsPerm,
      microphoneGranted: micPerm,
      togglesEnabled: {
        whatsapp: whatsappEnabled,
        telegram: telegramEnabled,
        sms: smsEnabled,
      },
      lastScanTimestamp: diag?.lastAnalysisTimestamp || diag?.lastNotificationTimestamp || 0,
      totalThreatsBlocked: diag?.totalThreatsBlocked || 0,
    };
  } catch {
    return {
      state: 'ERROR',
      label: 'Status unavailable',
      headline: 'Could not verify protection status',
      description: 'Unable to check device protection status right now. Pull down to refresh.',
      notificationAccessGranted: false,
      serviceConnected: false,
      smsPermissionGranted: false,
      microphoneGranted: false,
      togglesEnabled: { whatsapp: false, telegram: false, sms: false },
      lastScanTimestamp: 0,
      totalThreatsBlocked: 0,
    };
  }
}

export function subscribeProtectionRefresh(onForeground: () => void): () => void {
  const sub = AppState.addEventListener('change', (next) => {
    if (next === 'active') {
      onForeground();
    }
  });
  return () => sub.remove();
}
