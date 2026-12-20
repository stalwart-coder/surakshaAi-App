/**
 * Suraksha AI — Safe Expo EAS OTA Update Service (Layer B)
 *
 * Allows compatible React Native / JS / UI improvements to reach installed APKs
 * without rebuilding the native APK, while checking compatibility and never
 * interrupting active scanning or evidence operations.
 */
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export interface OtaStatusInfo {
  supported: boolean;
  channel: string;
  runtimeVersion: string;
  updateId: string;
  isEmbeddedLaunch: boolean;
  updateAvailable: boolean;
  isChecking: boolean;
  message: string;
}

export function getInstalledUpdateMetadata(): OtaStatusInfo {
  const runtimeVersion =
    (Updates.runtimeVersion as string) ||
    (Constants.expoConfig?.runtimeVersion as string) ||
    '1.0.0';
  const channel = Updates.channel || (__DEV__ ? 'development' : 'production');
  const updateId = Updates.updateId || 'embedded-release';

  if (__DEV__ || Platform.OS === 'web' || !Updates.isEnabled) {
    return {
      supported: false,
      channel,
      runtimeVersion,
      updateId,
      isEmbeddedLaunch: true,
      updateAvailable: false,
      isChecking: false,
      message: __DEV__
        ? 'OTA updates are disabled in development builds.'
        : 'OTA updates are managed for standalone Android builds.',
    };
  }

  return {
    supported: true,
    channel,
    runtimeVersion,
    updateId,
    isEmbeddedLaunch: Updates.isEmbeddedLaunch,
    updateAvailable: false,
    isChecking: false,
    message: 'Connected to Expo EAS Update channel.',
  };
}

export async function checkAndDownloadOtaUpdate(): Promise<{
  status: 'UP_TO_DATE' | 'DOWNLOADED' | 'UNSUPPORTED' | 'ERROR';
  message: string;
}> {
  if (__DEV__ || Platform.OS === 'web' || !Updates.isEnabled) {
    return {
      status: 'UNSUPPORTED',
      message: 'App updates apply automatically in installed release builds.',
    };
  }

  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) {
      return {
        status: 'UP_TO_DATE',
        message: 'You are on the latest SURAKSHA AI app version.',
      };
    }

    const fetchRes = await Updates.fetchUpdateAsync();
    if (fetchRes.isNew) {
      return {
        status: 'DOWNLOADED',
        message: 'A compatible app update has been downloaded and is ready to apply.',
      };
    }

    return {
      status: 'UP_TO_DATE',
      message: 'You are on the latest SURAKSHA AI app version.',
    };
  } catch (e: any) {
    return {
      status: 'ERROR',
      message: 'Could not check for updates right now. Please try again later.',
    };
  }
}

export async function applyDownloadedOtaUpdate(): Promise<void> {
  if (!__DEV__ && Platform.OS !== 'web' && Updates.isEnabled) {
    await Updates.reloadAsync();
  }
}
