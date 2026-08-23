import React, { createContext, useContext, useState, useEffect } from 'react';
import { SecurityAlert, FamilyContact, UserPreferences, AnalysisResult } from '../types/security';
import { TRANSLATIONS } from '../constants/translations';

interface SecurityContextType {
  hasCompletedOnboarding: boolean;
  completeOnboarding: () => void;
  protectionActive: boolean;
  toggleProtection: () => void;
  dailyStats: {
    messagesAnalyzed: number;
    threatsBlocked: number;
    linksInspected: number;
  };
  incrementScanStats: (isThreat: boolean, isLink?: boolean) => void;
  alerts: SecurityAlert[];
  dismissAlert: (id: string) => void;
  markAlertReported: (id: string) => void;
  markAlertSaved: (id: string) => void;
  familyMembers: FamilyContact[];
  toggleFamilyProtection: (id: string) => void;
  addFamilyMember: (member: Omit<FamilyContact, 'id' | 'recentAlertCount' | 'lastActive'>) => void;
  preferences: UserPreferences;
  updatePreferences: (updates: Partial<UserPreferences>) => void;
  updatePermission: (key: keyof UserPreferences['permissions'], value: boolean) => void;
  t: typeof TRANSLATIONS.en;
  language: 'en' | 'hi' | 'gu';
  setLanguage: (lang: 'en' | 'hi' | 'gu') => void;
  theme: 'dark' | 'light' | 'system';
  setTheme: (theme: 'dark' | 'light' | 'system') => void;
  currentSOSScenario: string | null;
  triggerSOS: (scenario: string) => void;
  clearSOS: () => void;
  latestScanResult: AnalysisResult | null;
  setLatestScanResult: (result: AnalysisResult | null) => void;
}

// Safe storage helper that works across React Native, Web, and memory
const storage = {
  getItem: (key: string): string | null => {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(key);
      }
    } catch (e) {}
    return null;
  },
  setItem: (key: string, value: string) => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch (e) {}
  },
};

const INITIAL_ALERTS: SecurityAlert[] = [
  {
    id: 'alert-1',
    title: 'Digital Arrest Threat Intercepted',
    category: 'Police Impersonation',
    riskLevel: 'CRITICAL',
    summary: 'Caller impersonating Mumbai Police DCP demanded ₹80,000 security deposit over WhatsApp call.',
    timestamp: '15m ago',
    sourceType: 'CALL_GUARD',
    isRead: false,
    isReported: false,
    evidenceSaved: true
  },
  {
    id: 'alert-2',
    title: 'Hinglish SBI KYC Phishing SMS',
    category: 'Bank KYC Expiry',
    riskLevel: 'HIGH',
    summary: 'Urgent account suspension message requesting link click to update PAN.',
    timestamp: '2h ago',
    sourceType: 'TEXT',
    isRead: false,
    isReported: true,
    evidenceSaved: true
  },
  {
    id: 'alert-3',
    title: 'Suspicious Shortened Link',
    category: 'URL Phishing',
    riskLevel: 'HIGH',
    summary: 'Link bit.ly/3xPowerPay attempting to mimic electricity payment portal.',
    timestamp: 'Yesterday',
    sourceType: 'LINK',
    isRead: true,
    isReported: false,
    evidenceSaved: false
  }
];

const INITIAL_FAMILY: FamilyContact[] = [
  {
    id: 'fam-1',
    name: 'Papa (Ramesh Kumar)',
    relation: 'Father',
    phone: '+91 98200 12345',
    avatarBg: 'bg-blue-600',
    protectionEnabled: true,
    sharingLevel: 'ALERT_ONLY',
    lastActive: 'Active 10m ago',
    recentAlertCount: 1
  },
  {
    id: 'fam-2',
    name: 'Mummy (Sunita Devi)',
    relation: 'Mother',
    phone: '+91 98200 67890',
    avatarBg: 'bg-emerald-600',
    protectionEnabled: true,
    sharingLevel: 'CATEGORY_ONLY',
    lastActive: 'Active 1h ago',
    recentAlertCount: 0
  },
  {
    id: 'fam-3',
    name: 'Dadi (Kamla Sharma)',
    relation: 'Grandmother',
    phone: '+91 98110 54321',
    avatarBg: 'bg-purple-600',
    protectionEnabled: true,
    sharingLevel: 'FULL_ANALYSIS',
    lastActive: 'Active 3h ago',
    recentAlertCount: 2
  }
];

const SecurityContext = createContext<SecurityContextType | null>(null);

export const SecurityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() => {
    return storage.getItem('suraksha_onboarding') === 'true';
  });

  const [protectionActive, setProtectionActive] = useState<boolean>(true);
  const [dailyStats, setDailyStats] = useState({
    messagesAnalyzed: 14,
    threatsBlocked: 3,
    linksInspected: 8
  });

  const [alerts, setAlerts] = useState<SecurityAlert[]>(() => {
    const saved = storage.getItem('suraksha_alerts');
    return saved ? JSON.parse(saved) : INITIAL_ALERTS;
  });

  const [familyMembers, setFamilyMembers] = useState<FamilyContact[]>(() => {
    const saved = storage.getItem('suraksha_family');
    return saved ? JSON.parse(saved) : INITIAL_FAMILY;
  });

  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    const saved = storage.getItem('suraksha_prefs');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return {
      theme: 'dark',
      language: 'en',
      largeText: false,
      highContrast: false,
      reducedMotion: false,
      soundFeedback: true,
      hapticSimulation: true,
      smartProtection: true,
      cloudSync: false,
      permissions: {
        messages: true,
        notifications: true,
        camera: false,
        storage: true,
        microphone: false
      }
    };
  });

  const [currentSOSScenario, setCurrentSOSScenario] = useState<string | null>(null);
  const [latestScanResult, setLatestScanResult] = useState<AnalysisResult | null>(null);

  // Sync to safe storage
  useEffect(() => {
    storage.setItem('suraksha_alerts', JSON.stringify(alerts));
  }, [alerts]);

  useEffect(() => {
    storage.setItem('suraksha_family', JSON.stringify(familyMembers));
  }, [familyMembers]);

  useEffect(() => {
    storage.setItem('suraksha_prefs', JSON.stringify(preferences));
  }, [preferences]);

  const completeOnboarding = () => {
    setHasCompletedOnboarding(true);
    storage.setItem('suraksha_onboarding', 'true');
  };

  const toggleProtection = () => setProtectionActive((prev) => !prev);

  const incrementScanStats = (isThreat: boolean, isLink: boolean = false) => {
    setDailyStats((prev) => ({
      messagesAnalyzed: prev.messagesAnalyzed + 1,
      threatsBlocked: isThreat ? prev.threatsBlocked + 1 : prev.threatsBlocked,
      linksInspected: isLink ? prev.linksInspected + 1 : prev.linksInspected
    }));
  };

  const dismissAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const markAlertReported = (id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, isReported: true } : a)));
  };

  const markAlertSaved = (id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, evidenceSaved: true } : a)));
  };

  const toggleFamilyProtection = (id: string) => {
    setFamilyMembers((prev) =>
      prev.map((f) => (f.id === id ? { ...f, protectionEnabled: !f.protectionEnabled } : f))
    );
  };

  const addFamilyMember = (member: Omit<FamilyContact, 'id' | 'recentAlertCount' | 'lastActive'>) => {
    const newMember: FamilyContact = {
      ...member,
      id: `fam-${Date.now()}`,
      recentAlertCount: 0,
      lastActive: 'Just joined'
    };
    setFamilyMembers((prev) => [newMember, ...prev]);
  };

  const updatePreferences = (updates: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...updates }));
  };

  const updatePermission = (key: keyof UserPreferences['permissions'], value: boolean) => {
    setPreferences((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [key]: value
      }
    }));
  };

  const setLanguage = (lang: 'en' | 'hi' | 'gu') => {
    updatePreferences({ language: lang });
  };

  const setTheme = (theme: 'dark' | 'light' | 'system') => {
    updatePreferences({ theme });
  };

  const triggerSOS = (scenario: string) => setCurrentSOSScenario(scenario);
  const clearSOS = () => setCurrentSOSScenario(null);

  const t = TRANSLATIONS[preferences.language] || TRANSLATIONS.en;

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
        dismissAlert,
        markAlertReported,
        markAlertSaved,
        familyMembers,
        toggleFamilyProtection,
        addFamilyMember,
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
        setLatestScanResult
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
