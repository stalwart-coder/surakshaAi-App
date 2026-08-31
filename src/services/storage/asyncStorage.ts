/**
 * Suraksha AI — Typed AsyncStorage Service
 * Replaces web-only localStorage with real on-device storage for React Native.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

export const STORAGE_KEYS = {
  ONBOARDING_DONE: "suraksha_onboarding",
  ALERTS: "suraksha_alerts",
  FAMILY: "suraksha_family",
  PREFERENCES: "suraksha_prefs",
  SMS_LAST_CHECKED: "suraksha_sms_ts",
  SMS_HASHES: "suraksha_sms_hashes",
  NOTIF_HASHES: "suraksha_notif_hashes",
  SCAN_HISTORY: "suraksha_scan_history",
  AUTO_SETTINGS: "suraksha_auto_settings",
  PERMISSION_ONBOARDING_DONE: "suraksha_perm_onboarding",
  PENDING_QUEUE: "suraksha_pending_queue",
} as const;

export type StorageKey = typeof STORAGE_KEYS[keyof typeof STORAGE_KEYS];

class SurakshaStorage {
  async getItem<T>(key: StorageKey): Promise<T | null> {
    try {
      const raw = await AsyncStorage.getItem(key);
      if (raw === null) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  async setItem<T>(key: StorageKey, value: T): Promise<void> {
    try { await AsyncStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
  async removeItem(key: StorageKey): Promise<void> {
    try { await AsyncStorage.removeItem(key); } catch {}
  }
  async getString(key: StorageKey): Promise<string | null> {
    try { return await AsyncStorage.getItem(key); } catch { return null; }
  }
  async setString(key: StorageKey, value: string): Promise<void> {
    try { await AsyncStorage.setItem(key, value); } catch {}
  }
  async clearAll(): Promise<void> {
    try { await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS)); } catch {}
  }
  syncGetItem(key: string): string | null {
    try { if (typeof localStorage !== "undefined") return localStorage.getItem(key); } catch {}
    return null;
  }
  syncSetItem(key: string, value: string): void {
    try { if (typeof localStorage !== "undefined") localStorage.setItem(key, value); } catch {}
  }
}

export const surakshaStorage = new SurakshaStorage();
