import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SecurityAlert, FamilyContact, UserPreferences, AnalysisResult } from '../types/security';
import { TRANSLATIONS, getTranslations, AppLanguageCode } from '../constants/translations';

interface DailyStats {
  messagesAnalyzed: number;
  threatsBlocked: number;
  linksInspected: number;
  evidenceSaved: number;
  lastResetDate: string; // YYYY-MM-DD
}

interface SecurityContextType {
  hasCompletedOnboarding: boolean;
  completeOnboarding: () => void;
  protectionActive: boolean;
  toggleProtection: () => void;
  dailyStats: DailyStats;
  incrementScanStats: (isThreat: boolean, isLink?: boolean) => void;
  alerts: SecurityAlert[];
  addAlert: (alert: SecurityAlert) => void;
  dismissAlert: (id: string) => void;
  markAlertReported: (id: string) => void;
  markAlertSaved: (id: string) => void;
  familyMembers: FamilyContact[];
  toggleFamilyProtection: (id: string) => void;
  addFamilyMember: (member: Omit<FamilyContact, 'id' | 'recentAlertCount' | 'lastActive'>) => void;
  removeFamilyMember: (id: string) => void;
  preferences: UserPreferences;
  updatePreferences: (updates: Partial<UserPreferences>) => void;
  updatePermission: (key: keyof UserPreferences['permissions'], value: boolean) => void;
  t: typeof TRANSLATIONS.en;
  language: AppLanguageCode;
  setLanguage: (lang: AppLanguageCode) => void;
  theme: 'dark' | 'light' | 'system';
  setTheme: (theme: 'dark' | 'light' | 'system') => void;
  currentSOSScenario: string | null;
  triggerSOS: (scenario: string) => void;
  clearSOS: () => void;
  latestScanResult: AnalysisResult | null;
  setLatestScanResult: (result: AnalysisResult | null) => void;
  clearLocalData: () => Promise<void>;
}

// AsyncStorage keys
const STORAGE_KEYS = {
  ALERTS: 'suraksha_alerts_v2',
  FAMILY: 'suraksha_family_v2',
  PREFS: 'suraksha_prefs_v2',
  ONBOARDING: 'suraksha_onboarding',
  PROTECTION: 'suraksha_protection',
  DAILY_STATS: 'suraksha_daily_stats_v2',
} as const;

// Get today's date string for daily reset
function getTodayString(): string {
  return new Date().toISOString().split('T')[0];
}

const DEFAULT_DAILY_STATS: DailyStats = {
  messagesAnalyzed: 0,
  threatsBlocked: 0,
  linksInspected: 0,
  evidenceSaved: 0,
  lastResetDate: getTodayString(),
};

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  language: 'en',
  largeText: false,
  highContrast: false,
  reducedMotion: false,
  soundFeedback: true,
  hapticSimulation: true,
  smartProtection: true,
  cloudSync: false,
  permissions: {
    messages: false,
    notifications: false,
    camera: false,
    storage: false,
    microphone: false,
  },
};

const SecurityContext = createContext<SecurityContextType | null>(null);

export const SecurityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(false);
  const [protectionActive, setProtectionActive] = useState<boolean>(false);

  // Real empty stats — will be loaded from AsyncStorage
  const [dailyStats, setDailyStats] = useState<DailyStats>(DEFAULT_DAILY_STATS);

  // Real empty alerts — loaded from AsyncStorage (no fake pre-loaded alerts)
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);

  // Real empty family list — loaded from AsyncStorage
  const [familyMembers, setFamilyMembers] = useState<FamilyContact[]>([]);

  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [currentSOSScenario, setCurrentSOSScenario] = useState<string | null>(null);
  const [latestScanResult, setLatestScanResult] = useState<AnalysisResult | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load all persisted data on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        const [onboarding, protection, alertsRaw, familyRaw, prefsRaw, statsRaw] =
          await Promise.all([
            AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING),
            AsyncStorage.getItem(STORAGE_KEYS.PROTECTION),
            AsyncStorage.getItem(STORAGE_KEYS.ALERTS),
            AsyncStorage.getItem(STORAGE_KEYS.FAMILY),
            AsyncStorage.getItem(STORAGE_KEYS.PREFS),
            AsyncStorage.getItem(STORAGE_KEYS.DAILY_STATS),
          ]);

        if (onboarding === 'true') setHasCompletedOnboarding(true);
        if (protection !== 'false') {
          setProtectionActive(true);
        } else {
          setProtectionActive(false);
        }

        if (alertsRaw) {
          try {
            setAlerts(JSON.parse(alertsRaw));
          } catch {}
        }

        if (familyRaw) {
          try {
            setFamilyMembers(JSON.parse(familyRaw));
          } catch {}
        }

        if (prefsRaw) {
          try {
            setPreferences(JSON.parse(prefsRaw));
          } catch {}
        }

        if (statsRaw) {
          try {
            const parsedStats: DailyStats = JSON.parse(statsRaw);
            // Reset daily counters if it's a new day
            const today = getTodayString();
            if (parsedStats.lastResetDate !== today) {
              const reset: DailyStats = {
                ...parsedStats,
                messagesAnalyzed: 0,
                linksInspected: 0,
                lastResetDate: today,
                // threatsBlocked and evidenceSaved are cumulative (not reset daily)
              };
              setDailyStats(reset);
              await AsyncStorage.setItem(STORAGE_KEYS.DAILY_STATS, JSON.stringify(reset));
            } else {
              setDailyStats(parsedStats);
            }
          } catch {}
        }
      } catch (e) {
        // Loading failed — keep defaults (all zeros, empty arrays)
      } finally {
        setIsLoaded(true);
      }
    };

    loadData();
  }, []);

  // Persist alerts whenever they change (after initial load)
  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(STORAGE_KEYS.ALERTS, JSON.stringify(alerts)).catch(() => {});
  }, [alerts, isLoaded]);

  // Persist family whenever it changes
  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(STORAGE_KEYS.FAMILY, JSON.stringify(familyMembers)).catch(() => {});
  }, [familyMembers, isLoaded]);

  // Persist preferences whenever they change
  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify(preferences)).catch(() => {});
  }, [preferences, isLoaded]);

  // Persist stats whenever they change
  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(STORAGE_KEYS.DAILY_STATS, JSON.stringify(dailyStats)).catch(() => {});
  }, [dailyStats, isLoaded]);

  const completeOnboarding = useCallback(() => {
    setHasCompletedOnboarding(true);
    AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'true').catch(() => {});
  }, []);

  const toggleProtection = useCallback(() => {
    setProtectionActive((prev) => {
      const next = !prev;
      AsyncStorage.setItem(STORAGE_KEYS.PROTECTION, next ? 'true' : 'false').catch(() => {});
      return next;
    });
  }, []);

  /**
   * Increment real scan counters. Called after every completed analysis.
   * isThreat: whether ML API returned SUSPICIOUS/HIGH/CRITICAL
   * isLink: whether the scan was a URL analysis
   */
  const incrementScanStats = useCallback((isThreat: boolean, isLink: boolean = false) => {
    setDailyStats((prev) => ({
      ...prev,
      messagesAnalyzed: prev.messagesAnalyzed + 1,
      threatsBlocked: isThreat ? prev.threatsBlocked + 1 : prev.threatsBlocked,
      linksInspected: isLink ? prev.linksInspected + 1 : prev.linksInspected,
    }));
  }, []);

  /**
   * Add a real detected threat alert (from SMS monitor, notification listener, share intent)
   * Checks for duplicate alert IDs before adding
   */
  const addAlert = useCallback((alert: SecurityAlert) => {
    setAlerts((prev) => {
      // Deduplication: don't add or inflate counters if same ID already present
      if (prev.some((a) => a.id === alert.id)) return prev;
      setDailyStats((statsPrev) => ({
        ...statsPrev,
        threatsBlocked: statsPrev.threatsBlocked + 1,
      }));
      // Keep latest 50 alerts max
      return [alert, ...prev].slice(0, 50);
    });
  }, []);

  const dismissAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const markAlertReported = useCallback((id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, isReported: true } : a)));
  }, []);

  const markAlertSaved = useCallback((id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, evidenceSaved: true } : a)));
    // Increment evidence saved counter
    setDailyStats((prev) => ({ ...prev, evidenceSaved: prev.evidenceSaved + 1 }));
  }, []);

  const toggleFamilyProtection = useCallback((id: string) => {
    setFamilyMembers((prev) =>
      prev.map((f) => (f.id === id ? { ...f, protectionEnabled: !f.protectionEnabled } : f))
    );
  }, []);

  const addFamilyMember = useCallback(
    (member: Omit<FamilyContact, 'id' | 'recentAlertCount' | 'lastActive'>) => {
      const newMember: FamilyContact = {
        ...member,
        id: `fam-${Date.now()}`,
        recentAlertCount: 0,
        lastActive: 'Just joined',
      };
      setFamilyMembers((prev) => [newMember, ...prev]);
    },
    []
  );

  const removeFamilyMember = useCallback((id: string) => {
    setFamilyMembers((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const updatePreferences = useCallback((updates: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...updates }));
  }, []);

  const updatePermission = useCallback(
    (key: keyof UserPreferences['permissions'], value: boolean) => {
      setPreferences((prev) => ({
        ...prev,
        permissions: { ...prev.permissions, [key]: value },
      }));
    },
    []
  );

  const setLanguage = useCallback(
    (lang: AppLanguageCode) => {
      updatePreferences({ language: lang });
    },
    [updatePreferences]
  );

  const setTheme = useCallback(
    (theme: 'dark' | 'light' | 'system') => {
      updatePreferences({ theme });
    },
    [updatePreferences]
  );

  const triggerSOS = useCallback((scenario: string) => setCurrentSOSScenario(scenario), []);
  const clearSOS = useCallback(() => setCurrentSOSScenario(null), []);

  const clearLocalData = useCallback(async () => {
    setAlerts([]);
    setDailyStats({ ...DEFAULT_DAILY_STATS, lastResetDate: getTodayString() });
    setLatestScanResult(null);
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.ALERTS,
        STORAGE_KEYS.DAILY_STATS,
        'suraksha_evidence_vault_v1',
        'suraksha_scan_history',
      ]);
    } catch {}
  }, []);

  const t = getTranslations(preferences.language);

  return (
    <SecurityContext.Provider
      value={{
        hasCompletedOnboarding,
        completeOnboarding,
        protectionActive,
        toggleProtection,
        dailyStats,
        incrementScanStats,
        alerts,
        addAlert,
        dismissAlert,
        markAlertReported,
        markAlertSaved,
        familyMembers,
        toggleFamilyProtection,
        addFamilyMember,
        removeFamilyMember,
        preferences,
        updatePreferences,
        updatePermission,
        t,
        language: preferences.language,
        setLanguage,
        theme: preferences.theme,
        setTheme,
        currentSOSScenario,
        triggerSOS,
        clearSOS,
        latestScanResult,
        setLatestScanResult,
        clearLocalData,
      }}
    >
      {children}
    </SecurityContext.Provider>
  );
};

export const useSecurity = () => {
  const context = useContext(SecurityContext);
  if (!context) {
    throw new Error('useSecurity must be used within a SecurityProvider');
  }
  return context;
};
