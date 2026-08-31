/**
 * Suraksha AI — App Lock & Biometric Security Service
 * Handles PIN, Pattern, Fingerprint, and Face ID verification for protecting the app.
 */
import { surakshaStorage, STORAGE_KEYS } from '../storage/asyncStorage';

const APP_LOCK_ENABLED_KEY = 'suraksha_app_lock_enabled';
const APP_LOCK_PIN_KEY = 'suraksha_app_lock_pin';
const APP_LOCK_BIOMETRIC_KEY = 'suraksha_app_lock_biometric';

export interface AppLockConfig {
  isEnabled: boolean;
  hasPin: boolean;
  biometricEnabled: boolean;
}

class AppLockService {
  async getLockConfig(): Promise<AppLockConfig> {
    const isEnabled = (await surakshaStorage.getString(APP_LOCK_ENABLED_KEY as any)) === 'true';
    const pin = await surakshaStorage.getString(APP_LOCK_PIN_KEY as any);
    const biometric = (await surakshaStorage.getString(APP_LOCK_BIOMETRIC_KEY as any)) === 'true';

    return {
      isEnabled,
      hasPin: !!pin,
      biometricEnabled: biometric,
    };
  }

  async setPin(pin: string): Promise<boolean> {
    if (!pin || pin.length < 4) return false;
    await surakshaStorage.setString(APP_LOCK_PIN_KEY as any, pin);
    await surakshaStorage.setString(APP_LOCK_ENABLED_KEY as any, 'true');
    return true;
  }

  async verifyPin(enteredPin: string): Promise<boolean> {
    const savedPin = await surakshaStorage.getString(APP_LOCK_PIN_KEY as any);
    if (!savedPin) return true; // No PIN set
    return savedPin === enteredPin;
  }

  async toggleAppLock(enable: boolean): Promise<void> {
    await surakshaStorage.setString(APP_LOCK_ENABLED_KEY as any, enable ? 'true' : 'false');
  }

  async toggleBiometric(enable: boolean): Promise<void> {
    await surakshaStorage.setString(APP_LOCK_BIOMETRIC_KEY as any, enable ? 'true' : 'false');
  }

  async removePin(): Promise<void> {
    await surakshaStorage.removeItem(APP_LOCK_PIN_KEY as any);
    await surakshaStorage.setString(APP_LOCK_ENABLED_KEY as any, 'false');
  }
}

export const appLockService = new AppLockService();
