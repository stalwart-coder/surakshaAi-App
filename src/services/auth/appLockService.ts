/**
 * Suraksha AI — App Lock & Biometric Security Service
 * Stores salted SHA-256 PIN hashes (never plain-text PINs).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sha256Hex, generateSalt } from '../../utils/crypto';

const APP_LOCK_ENABLED_KEY = 'suraksha_app_lock_enabled';
const APP_LOCK_PIN_HASH_KEY = 'suraksha_app_lock_pin_hash';
const APP_LOCK_PIN_SALT_KEY = 'suraksha_app_lock_pin_salt';
const LEGACY_PLAIN_PIN_KEY = 'suraksha_app_lock_pin';
const APP_LOCK_BIOMETRIC_KEY = 'suraksha_app_lock_biometric';

export interface AppLockConfig {
  isEnabled: boolean;
  hasPin: boolean;
  biometricEnabled: boolean;
}

class AppLockService {
  async getLockConfig(): Promise<AppLockConfig> {
    const [enabledStr, pinHash, legacyPin, bioStr] = await Promise.all([
      AsyncStorage.getItem(APP_LOCK_ENABLED_KEY),
      AsyncStorage.getItem(APP_LOCK_PIN_HASH_KEY),
      AsyncStorage.getItem(LEGACY_PLAIN_PIN_KEY),
      AsyncStorage.getItem(APP_LOCK_BIOMETRIC_KEY),
    ]);

    if (!pinHash && legacyPin) {
      await this.setPin(legacyPin);
      await AsyncStorage.removeItem(LEGACY_PLAIN_PIN_KEY);
      return {
        isEnabled: enabledStr === 'true',
        hasPin: true,
        biometricEnabled: bioStr === 'true',
      };
    }

    return {
      isEnabled: enabledStr === 'true',
      hasPin: !!pinHash,
      biometricEnabled: bioStr === 'true',
    };
  }

  async setPin(pin: string): Promise<boolean> {
    if (!pin || !/^\d{4,6}$/.test(pin)) return false;
    const salt = generateSalt(16);
    const hash = sha256Hex(`${salt}:${pin}`);
    await Promise.all([
      AsyncStorage.setItem(APP_LOCK_PIN_SALT_KEY, salt),
      AsyncStorage.setItem(APP_LOCK_PIN_HASH_KEY, hash),
      AsyncStorage.setItem(APP_LOCK_ENABLED_KEY, 'true'),
      AsyncStorage.removeItem(LEGACY_PLAIN_PIN_KEY),
    ]);
    return true;
  }

  async verifyPin(enteredPin: string): Promise<boolean> {
    const [salt, savedHash, legacyPin] = await Promise.all([
      AsyncStorage.getItem(APP_LOCK_PIN_SALT_KEY),
      AsyncStorage.getItem(APP_LOCK_PIN_HASH_KEY),
      AsyncStorage.getItem(LEGACY_PLAIN_PIN_KEY),
    ]);

    if (savedHash && salt) {
      return sha256Hex(`${salt}:${enteredPin}`) === savedHash;
    }

    if (legacyPin) {
      const ok = legacyPin === enteredPin;
      if (ok) {
        await this.setPin(legacyPin);
      }
      return ok;
    }

    return false;
  }

  async changePin(currentPin: string, newPin: string): Promise<{ success: boolean; error?: string }> {
    const valid = await this.verifyPin(currentPin);
    if (!valid) {
      return { success: false, error: 'Current PIN is incorrect.' };
    }
    const ok = await this.setPin(newPin);
    if (!ok) {
      return { success: false, error: 'New PIN must be 4 digits.' };
    }
    return { success: true };
  }

  async toggleAppLock(enable: boolean): Promise<void> {
    await AsyncStorage.setItem(APP_LOCK_ENABLED_KEY, enable ? 'true' : 'false');
  }

  async toggleBiometric(enable: boolean): Promise<void> {
    await AsyncStorage.setItem(APP_LOCK_BIOMETRIC_KEY, enable ? 'true' : 'false');
  }

  async removePin(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(APP_LOCK_PIN_HASH_KEY),
      AsyncStorage.removeItem(APP_LOCK_PIN_SALT_KEY),
      AsyncStorage.removeItem(LEGACY_PLAIN_PIN_KEY),
      AsyncStorage.setItem(APP_LOCK_ENABLED_KEY, 'false'),
    ]);
  }
}

export const appLockService = new AppLockService();
