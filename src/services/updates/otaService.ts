/**
 * Suraksha AI — Safe Expo EAS OTA Update Service (Layer B)
 *
 * Uses official `expo-updates` APIs to dynamically check, download,
 * and apply compatible over-the-air updates on installed Android builds.
 * No update IDs are hardcoded; all values come from the running binary.
 */
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const LAST_CHECKED_KEY = 'suraksha_ota_last_checked_v1';

export interface OtaStatusInfo {
  supported: boolean;
  appVersion: string;
  nativeBuildVersion: string;
  channel: string;
  runtimeVersion: string;
  updateId: string;
  isEmbeddedLaunch: boolean;
  createdAt: string | null;
  message: string;
}

let inFlightCheck = false;

export function getInstalledUpdateMetadata(): OtaStatusInfo {
  const appVersion = Constants.expoConfig?.version || '1.0.0';
  const nativeBuildVersion =
    (Constants.nativeBuildVersion as string) ||
    String(Constants.expoConfig?.android?.versionCode || '1');
  const runtimeVersion =
    (Updates.runtimeVersion as string) ||
    (Constants.expoConfig?.runtimeVersion as string) ||
    '1.0.0';
  const channel = Updates.channel || (__DEV__ ? 'development' : 'production');
  const updateId = Updates.updateId || 'embedded-release';
  const createdAt = Updates.createdAt ? new Date(Updates.createdAt).toLocaleString() : null;

  if (__DEV__ || Platform.OS === 'web' || !Updates.isEnabled) {
    return {
      supported: false,
      appVersion,
      nativeBuildVersion,
      channel,
      runtimeVersion,
      updateId,
      isEmbeddedLaunch: true,
      createdAt,
      message: __DEV__
        ? 'Over-the-air updates are disabled in development builds.'
        : 'Over-the-air updates run on installed Android release builds.',
    };
  }

  return {
    supported: true,
    appVersion,
    nativeBuildVersion,
    channel,
    runtimeVersion,
    updateId,
    isEmbeddedLaunch: Updates.isEmbeddedLaunch,
    createdAt,
    message: Updates.isEmbeddedLaunch
      ? 'Running the embedded release bundle.'
      : 'Running an applied over-the-air update.',
  };
}

export async function getLastUpdateCheckTime(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(LAST_CHECKED_KEY);
  } catch {
    return null;
  }
}

async function saveLastUpdateCheckTime(): Promise<string> {
  const now = new Date().toLocaleString();
  try {
    await AsyncStorage.setItem(LAST_CHECKED_KEY, now);
  } catch {}
  return now;
}

export interface OtaCheckDownloadResult {
  status: 'UP_TO_DATE' | 'DOWNLOADED' | 'UNSUPPORTED' | 'BUSY' | 'ERROR';
  message: string;
  checkedAt?: string;
}

export async function checkAndDownloadOtaUpdate(
  onStage?: (stage: 'CHECKING' | 'DOWNLOADING') => void
): Promise<OtaCheckDownloadResult> {
  if (inFlightCheck) {
    return {
      status: 'BUSY',
      message: 'An update check is already in progress.',
    };
  }

  if (__DEV__ || Platform.OS === 'web' || !Updates.isEnabled) {
    return {
      status: 'UNSUPPORTED',
      message: 'Over-the-air update checks are available only in installed release builds.',
    };
  }

  inFlightCheck = true;
  try {
    onStage?.('CHECKING');
    const check = await Updates.checkForUpdateAsync();
    const checkedAt = await saveLastUpdateCheckTime();

    if (!check.isAvailable) {
      return {
        status: 'UP_TO_DATE',
        message: 'You are on the latest SURAKSHA AI version.',
        checkedAt,
      };
    }

    onStage?.('DOWNLOADING');
    const fetchRes = await Updates.fetchUpdateAsync();
    if (fetchRes.isNew) {
      return {
        status: 'DOWNLOADED',
        message: 'A new compatible update has been downloaded and is ready to install.',
        checkedAt,
      };
    }

    return {
      status: 'UP_TO_DATE',
      message: 'You are on the latest SURAKSHA AI version.',
      checkedAt,
    };
  } catch {
    return {
      status: 'ERROR',
      message:
        'Could not reach the update service. Check your internet connection and try again.',
    };
  } finally {
    inFlightCheck = false;
  }
}

export async function applyDownloadedOtaUpdate(): Promise<void> {
  if (!__DEV__ && Platform.OS !== 'web' && Updates.isEnabled) {
    await Updates.reloadAsync();
  }
}
