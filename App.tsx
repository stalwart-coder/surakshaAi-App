import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Modal, TouchableOpacity, Alert, BackHandler, AppState } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { AuthProvider, useAuth } from './src/store/authStore';
import { SecurityProvider, useSecurity } from './src/store/securityStore';
import { TYPOGRAPHY } from './src/theme/typography';
import { RADIUS, SPACING } from './src/theme/tokens';

// Mobile Container & Chrome
import { MobileFrame } from './src/components/native/MobileFrame';
import { MobileHeader } from './src/components/native/MobileHeader';
import { MobileTabBar, NativeTabType } from './src/components/native/MobileTabBar';

// Auth Screens
import { LoginScreen } from './src/screens/auth/LoginScreen';
import { RegisterScreen } from './src/screens/auth/RegisterScreen';
import { PhoneOTPScreen } from './src/screens/auth/PhoneOTPScreen';
import { ForgotPasswordScreen } from './src/screens/auth/ForgotPasswordScreen';

// Guide Screens
import { InteractiveGuideScreen } from './src/screens/guide/InteractiveGuideScreen';
import { HowToUseScreen } from './src/screens/guide/HowToUseScreen';

// Main Screens
import { HomeScreen } from './src/screens/HomeScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { AnalysisResultScreen } from './src/screens/AnalysisResultScreen';
import { SOSScreen } from './src/screens/SOSScreen';
import { AlertsScreen } from './src/screens/AlertsScreen';
import { IntelligenceScreen } from './src/screens/IntelligenceScreen';
import { EvidenceVaultScreen } from './src/screens/EvidenceVaultScreen';
import { ScanHistoryScreen } from './src/screens/ScanHistoryScreen';
import { FamilyScreen } from './src/screens/FamilyScreen';
import { AssistantScreen } from './src/screens/AssistantScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { AppUpdatesScreen } from './src/screens/AppUpdatesScreen';
import { AutoProtectionScreen } from './src/screens/AutoProtectionScreen';
import { PermissionOnboardingScreen } from './src/screens/PermissionOnboardingScreen';
import { ThreatDetailScreen } from './src/screens/ThreatDetailScreen';
import { DeveloperDiagnosticsScreen } from './src/screens/DeveloperDiagnosticsScreen';
import { ScanType, SecurityAlert, AnalysisResult } from './src/types/security';
import { Linking } from 'react-native';

// Background task registration (must be imported at top level)
import './src/tasks/smsBackgroundTask';

// Automatic protection services & native bridge
import { setupNotificationChannels, requestNotificationPermission } from './src/services/alerts/notificationService';
import { startClipboardMonitor, stopClipboardMonitor } from './src/services/monitoring/clipboardMonitor';
import { runSmsScanCycle } from './src/services/monitoring/smsMonitor';
import { surakshaStorage, STORAGE_KEYS } from './src/services/storage/asyncStorage';
import { analyzeWithML } from './src/services/mlNLP';
import { AppLockModal } from './src/components/security/AppLockModal';
import { appLockService } from './src/services/auth/appLockService';
import {
  subscribeToNativeThreats,
  getNativeStoredThreats,
  getInitialSharedContent,
  clearSharedContent,
  subscribeToSharedContent,
  syncAutoProtectionSettings,
  SharedIncomingContent,
} from './src/services/native/notificationListenerModule';
import { getBackendBaseUrl, notifyFamilyAlertApi } from './src/services/api/apiClient';

type AuthViewType = 'LOGIN' | 'REGISTER' | 'PHONE_OTP' | 'FORGOT_PASSWORD';
type SubViewType =
  | 'NONE'
  | 'VAULT'
  | 'HISTORY'
  | 'FAMILY'
  | 'ASSISTANT'
  | 'HOW_TO_USE'
  | 'GUIDE_REPLAY'
  | 'ALERTS_DETAIL'
  | 'THREAT_DETAIL'
  | 'AUTO_PROTECTION'
  | 'PERMISSION_ONBOARDING'
  | 'DIAGNOSTICS'
  | 'INTELLIGENCE'
  | 'SETTINGS'
  | 'APP_UPDATES';

const MainAppContent: React.FC = () => {
  const { isAuthenticated, isLoading: authLoading, authToken, user } = useAuth();
  const {
    hasCompletedOnboarding,
    completeOnboarding,
    latestScanResult,
    setLatestScanResult,
    alerts,
    addAlert,
    familyMembers,
    language,
    setLanguage,
    t,
  } = useSecurity();
  const { colors, isDark } = useTheme();

  // Navigation States
  const [authView, setAuthView] = useState<AuthViewType>('LOGIN');
  const [activeTab, setActiveTab] = useState<NativeTabType>('home');
  const [activeScanType, setActiveScanType] = useState<ScanType>('TEXT');
  const [prefillScanQuery, setPrefillScanQuery] = useState<string>('');
  const [assistantInitialPrompt, setAssistantInitialPrompt] = useState<string>('');
  const [activeSubView, setActiveSubView] = useState<SubViewType>('NONE');
  const [selectedAlert, setSelectedAlert] = useState<SecurityAlert | null>(null);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [incomingSharedItem, setIncomingSharedItem] = useState<SharedIncomingContent | null>(null);

  // Permission onboarding
  const [showPermOnboarding, setShowPermOnboarding] = useState(false);

  // App Lock Security States
  const [isLocked, setIsLocked] = useState(false);
  const [isSettingPinModal, setIsSettingPinModal] = useState(false);

  // Clipboard scam detection modal
  const [clipboardScamModal, setClipboardScamModal] = useState<{
    visible: boolean;
    text: string;
    score: number;
    signals: string[];
  }>({ visible: false, text: '', score: 0, signals: [] });
  const [clipboardAnalyzing, setClipboardAnalyzing] = useState(false);

  // Stable refs so the native listener / sync effect never churns when alerts or profile update
  const alertsRef = useRef(alerts);
  const userRef = useRef(user);
  const authTokenRef = useRef(authToken);
  const familyMembersRef = useRef(familyMembers);
  const lastAlertIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => { alertsRef.current = alerts; }, [alerts]);
  useEffect(() => { userRef.current = user; }, [user]);
  useEffect(() => { authTokenRef.current = authToken; }, [authToken]);
  useEffect(() => { familyMembersRef.current = familyMembers; }, [familyMembers]);

  // Handler for opening ThreatDetailScreen
  const openThreatDetail = useCallback(async (threatId: string, directAlert?: SecurityAlert) => {
    if (directAlert) {
      setSelectedAlert(directAlert);
      setActiveSubView('THREAT_DETAIL');
      return;
    }
    const currentAlerts = alertsRef.current;
    const found = currentAlerts.find((a) => a.id === threatId || a.id.includes(threatId));
    if (found) {
      setSelectedAlert(found);
      setActiveSubView('THREAT_DETAIL');
      return;
    }

    // Try finding in native stored threats
    try {
      const nativeStored = await getNativeStoredThreats();
      const nativeFound = nativeStored.find((a) => a.id === threatId || a.id.includes(threatId));
      if (nativeFound) {
        addAlert(nativeFound);
        setSelectedAlert(nativeFound);
        setActiveSubView('THREAT_DETAIL');
        return;
      }
    } catch { }

    // If alerts exist, show the newest alert
    if (currentAlerts.length > 0) {
      setSelectedAlert(currentAlerts[0]);
      setActiveSubView('THREAT_DETAIL');
      return;
    }

    // Fallback alert container if loading directly by threatId
    const fallbackAlert: SecurityAlert = {
      id: threatId,
      title: 'WhatsApp — Threat Intercepted',
      category: 'Automatic Scam Detection',
      riskLevel: 'HIGH',
      summary: 'A suspicious message was detected and analyzed by Suraksha AI.',
      timestamp: 'Just now',
      sourceType: 'TEXT',
      isRead: false,
      isReported: false,
      evidenceSaved: false,
    };
    setSelectedAlert(fallbackAlert);
    setActiveSubView('THREAT_DETAIL');
  }, [addAlert]);

  // Initialize protection services when user is authenticated
  useEffect(() => {
    if (!isAuthenticated) return;

    let isCancelled = false;

    const init = async () => {
      // Sync backend URL and user auth token to native Android NotificationListenerService
      const backendBase = getBackendBaseUrl();
      syncAutoProtectionSettings({
        backendUrl: backendBase ? `${backendBase}/scan/text` : '',
        authToken: authTokenRef.current || '',
      }).catch(() => { });

      // Setup notification channels
      await setupNotificationChannels();
      await requestNotificationPermission();

      // Check if permission onboarding was shown
      const permDone = await surakshaStorage.getString(STORAGE_KEYS.PERMISSION_ONBOARDING_DONE);
      if (!permDone && !isCancelled) {
        setShowPermOnboarding(true);
      }

      // Check if App Lock is enabled
      const lockConfig = await appLockService.getLockConfig();
      if (lockConfig.isEnabled && lockConfig.hasPin && !isCancelled) {
        setIsLocked(true);
      }

      // Sync any stored threats captured by native background service while app was closed
      try {
        const nativeStored = await getNativeStoredThreats();
        if (nativeStored && nativeStored.length > 0) {
          nativeStored.forEach((t) => {
            if (!lastAlertIdsRef.current.has(t.id)) {
              addAlert(t);
              lastAlertIdsRef.current.add(t.id);
            }
          });
        }
      } catch { }

      // Live 5-minute active SMS / Threat scan interval
      runSmsScanCycle();
      const smsInterval = setInterval(() => {
        runSmsScanCycle();
      }, 5 * 60 * 1000);

      return () => {
        clearInterval(smsInterval);
      };
    };

    let cleanupTimer: (() => void) | undefined;
    init().then((fn) => {
      if (isCancelled) {
        fn?.();
      } else {
        cleanupTimer = fn;
      }
    });

    // 1. Subscribe to real-time threats emitted by native Android listener
    const unsubscribeNative = subscribeToNativeThreats((threat) => {
      lastAlertIdsRef.current.add(threat.id);
      addAlert(threat);
      const currentUser = userRef.current;
      const currentFamily = familyMembersRef.current;
      if (
        currentUser &&
        currentUser.authMethod !== 'GUEST' &&
        (threat.riskLevel === 'HIGH' || threat.riskLevel === 'CRITICAL') &&
        currentFamily.some((m) => m.protectionEnabled)
      ) {
        notifyFamilyAlertApi({
          scamCategory: threat.category || 'Scam Threat',
          riskLevel: threat.riskLevel,
          summary: threat.summary,
        }).catch(() => { });
      }
    });

    // 2. Notification tap handler — opens exact threat if threatId is in payload
    const subNotif = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data;
      if (data?.threatId) {
        openThreatDetail(data.threatId);
      } else if (data?.scanId) {
        openThreatDetail(data.scanId);
      } else {
        setActiveTab('intel');
        setActiveSubView('NONE');
      }
    });

    // 3. Deep link handler: suraksha://threat/:id
    const handleDeepLink = (event: { url: string }) => {
      const url = event?.url || '';
      if (url.includes('suraksha://threat/')) {
        const threatId = url.replace('suraksha://threat/', '').split('?')[0].trim();
        if (threatId) {
          openThreatDetail(threatId);
        }
      }
    };

    const subLinking = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then((initialUrl) => {
      if (initialUrl) {
        handleDeepLink({ url: initialUrl });
      }
    });

    // 4. Shared Content Target (Android Share -> Suraksha AI)
    getInitialSharedContent().then((shared) => {
      if (shared) {
        setIncomingSharedItem(shared);
        setActiveTab('scan');
        setActiveSubView('NONE');
        clearSharedContent();
      }
    });

    const unsubscribeShared = subscribeToSharedContent((shared) => {
      if (shared) {
        setIncomingSharedItem(shared);
        setActiveTab('scan');
        setActiveSubView('NONE');
        clearSharedContent();
      }
    });

    // 5. AppState listener — sync native threats when app resumes from background.
    const syncNativeThreatsOnResume = async () => {
      try {
        const nativeStored = await getNativeStoredThreats();
        if (nativeStored && nativeStored.length > 0) {
          nativeStored.forEach((t) => {
            if (!lastAlertIdsRef.current.has(t.id)) {
              addAlert(t);
              lastAlertIdsRef.current.add(t.id);
            }
          });
        }
      } catch { }
    };

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncNativeThreatsOnResume();
      }
    });

    return () => {
      isCancelled = true;
      stopClipboardMonitor();
      if (cleanupTimer) cleanupTimer();
      unsubscribeNative();
      subNotif.remove();
      subLinking.remove();
      unsubscribeShared();
      appStateSubscription.remove();
    };
  }, [isAuthenticated, addAlert, openThreatDetail]);

  // Hardware Back Button Handler for Android
  useEffect(() => {
    const onBackPress = () => {
      if (activeSubView !== 'NONE') {
        setActiveSubView('NONE');
        return true;
      }
      if (latestScanResult !== null) {
        setLatestScanResult(null);
        return true;
      }
      if (activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }
      return false;
    };

    const backSubscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backSubscription.remove();
  }, [activeSubView, latestScanResult, activeTab, setLatestScanResult]);

  const handleClipboardAnalyze = async () => {
    setClipboardAnalyzing(true);
    try {
      const result = await analyzeWithML(clipboardScamModal.text, 'TEXT');
      setClipboardScamModal((prev) => ({ ...prev, visible: false }));
      setLatestScanResult(result);
      setActiveTab('scan');
    } catch {
      Alert.alert('Analysis Failed', 'Could not analyze this content. Please try again.');
    } finally {
      setClipboardAnalyzing(false);
    }
  };

  // Subview Title map
  const getSubViewTitle = () => {
    switch (activeSubView) {
      case 'VAULT': return { title: 'Evidence Vault', subtitle: 'Saved scam reports & files' };
      case 'HISTORY': return { title: 'Scan History', subtitle: 'Past security checks' };
      case 'FAMILY': return { title: 'Family Circle', subtitle: 'Family security members' };
      case 'ASSISTANT': return { title: 'AI Assistant', subtitle: 'Safety advice & guidance' };
      case 'HOW_TO_USE': return { title: 'User Guide', subtitle: 'How to use Suraksha AI' };
      case 'GUIDE_REPLAY': return { title: 'Interactive Tour', subtitle: 'Security features overview' };
      case 'ALERTS_DETAIL': return { title: 'Security Alert', subtitle: 'Threat details & advice' };
      case 'THREAT_DETAIL': return { title: 'Alert Details', subtitle: 'Summary & safety actions' };
      case 'AUTO_PROTECTION': return { title: 'Notification Access', subtitle: 'Background monitoring settings' };
      case 'PERMISSION_ONBOARDING': return { title: 'Setup Protection', subtitle: 'Permissions configuration' };
      case 'DIAGNOSTICS': return { title: 'System Diagnostics', subtitle: 'Background service status' };
      case 'INTELLIGENCE': return { title: 'Scam Guide', subtitle: 'Common fraud patterns' };
      case 'SETTINGS': return { title: 'Settings', subtitle: 'Account, preferences & updates' };
      case 'APP_UPDATES': return { title: 'App Updates & Version', subtitle: 'Installed version & OTA updates' };
      default: return { title: 'Suraksha AI', subtitle: 'Your Protection' };
    }
  };

  const handleOpenScanType = (type: ScanType) => {
    setActiveScanType(type);
    setPrefillScanQuery('');
    setActiveSubView('NONE');
    setLatestScanResult(null);
    setActiveTab('scan');
  };

  const handleOpenSOS = () => {
    setActiveSubView('NONE');
    setLatestScanResult(null);
    setActiveTab('sos');
  };

  const handleViewAlertDetails = (alert: SecurityAlert) => {
    setSelectedAlert(alert);
    setActiveSubView('THREAT_DETAIL');
  };

  const handleSelectHistoryScan = (scan: AnalysisResult) => {
    setLatestScanResult(scan);
    setActiveSubView('NONE');
    setActiveTab('scan');
  };

  if (authLoading) {
    return (
      <View style={[styles.loadingCenter, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Securing session...
        </Text>
      </View>
    );
  }

  // 1. Auth Flow
  if (!isAuthenticated) {
    return (
      <MobileFrame>
        {authView === 'LOGIN' ? (
          <LoginScreen
            onNavigateRegister={() => setAuthView('REGISTER')}
            onNavigatePhoneOTP={() => setAuthView('PHONE_OTP')}
            onNavigateForgotPassword={() => setAuthView('FORGOT_PASSWORD')}
          />
        ) : authView === 'REGISTER' ? (
          <RegisterScreen
            onNavigateLogin={() => setAuthView('LOGIN')}
          />
        ) : authView === 'PHONE_OTP' ? (
          <PhoneOTPScreen onNavigateLogin={() => setAuthView('LOGIN')} />
        ) : (
          <ForgotPasswordScreen onNavigateLogin={() => setAuthView('LOGIN')} />
        )}
      </MobileFrame>
    );
  }

  const subviewInfo = getSubViewTitle();

  return (
    <MobileFrame>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['right', 'left']}>
        <StatusBar style={isDark ? 'light' : 'dark'} translucent />

        {/* Global Mobile Top Header */}
        <MobileHeader
          isSubView={activeSubView !== 'NONE' || (latestScanResult !== null && activeTab === 'scan')}
          title={latestScanResult && activeTab === 'scan' ? 'Scan Result' : subviewInfo.title}
          subtitle={latestScanResult && activeTab === 'scan' ? 'Safety Report' : subviewInfo.subtitle}
          onBack={() => {
            if (latestScanResult && activeTab === 'scan') {
              setLatestScanResult(null);
            } else {
              setActiveSubView('NONE');
            }
          }}
          onOpenSOS={handleOpenSOS}
          onOpenAlerts={() => {
            setActiveSubView('NONE');
            setActiveTab('intel');
          }}
          onOpenSettings={() => {
            setLatestScanResult(null);
            setActiveSubView((prev) => (prev === 'SETTINGS' ? prev : 'SETTINGS'));
          }}
          onOpenHistory={() => {
            setActiveSubView('HISTORY');
          }}
          onOpenLanguage={() => setLangModalOpen(true)}
        />

        {/* Permission Onboarding — shown once after auth */}
        <Modal visible={showPermOnboarding} animationType="slide" statusBarTranslucent>
          <PermissionOnboardingScreen onComplete={() => setShowPermOnboarding(false)} />
        </Modal>

        {/* App Lock PIN Verification Modal */}
        <AppLockModal
          visible={isLocked}
          onUnlocked={() => setIsLocked(false)}
        />

        {/* App Lock Set New PIN Modal */}
        <AppLockModal
          visible={isSettingPinModal}
          isSettingNewPin
          onUnlocked={() => setIsSettingPinModal(false)}
          onCloseSetting={() => setIsSettingPinModal(false)}
        />

        {/* Clipboard Scam Detection Modal */}
        <Modal visible={clipboardScamModal.visible} transparent animationType="fade">
          <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
            <View style={[styles.scamDetectModal, { backgroundColor: colors.card, borderColor: '#f59e0b' }]}>
              <View style={styles.scamModalHeader}>
                <View style={[styles.scamIconBox, { backgroundColor: 'rgba(245,158,11,0.15)' }]}>
                  <Ionicons name="clipboard-outline" size={22} color="#f59e0b" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[{ color: colors.warning, fontSize: 12, fontWeight: '600' }]}>Clipboard alert</Text>
                  <Text style={[{ color: colors.text, fontSize: 15, fontWeight: '700' }]}>Suspicious text copied</Text>
                </View>
              </View>
              <Text style={[{ color: colors.textSecondary, fontSize: 12, lineHeight: 17, marginBottom: 8 }]}>
                Your clipboard contains text with {clipboardScamModal.score}% suspicion score.
              </Text>
              {clipboardScamModal.signals.slice(0, 4).map((s, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 3 }}>
                  <Ionicons name="alert-circle" size={12} color="#f59e0b" />
                  <Text style={[{ color: colors.textMuted, fontSize: 11 }]}>{s}</Text>
                </View>
              ))}
              <Text style={[{ color: colors.textMuted, fontSize: 11, fontStyle: 'italic', marginTop: 6, marginBottom: 12 }]} numberOfLines={2}>
                "{clipboardScamModal.text}"
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.scamModalBtn, { backgroundColor: '#f59e0b', flex: 2 }]}
                  onPress={handleClipboardAnalyze}
                  disabled={clipboardAnalyzing}
                >
                  <Ionicons name="scan" size={14} color="#fff" />
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600' }}>
                    {clipboardAnalyzing ? 'Checking...' : 'Check Message'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.scamModalBtn, { backgroundColor: colors.surface, flex: 1 }]}
                  onPress={() => setClipboardScamModal((p) => ({ ...p, visible: false }))}
                >
                  <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>Ignore</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Main Body Router */}
        <View style={styles.mainContent}>
          {activeSubView === 'VAULT' ? (
            <EvidenceVaultScreen />
          ) : activeSubView === 'HISTORY' ? (
            <ScanHistoryScreen
              onSelectScan={handleSelectHistoryScan}
              onBack={() => setActiveSubView('NONE')}
            />
          ) : activeSubView === 'FAMILY' ? (
            <FamilyScreen />
          ) : activeSubView === 'ASSISTANT' ? (
            <AssistantScreen
              initialPrompt={assistantInitialPrompt}
              onAction={(action) => {
                if (action === 'OPEN_SOS') {
                  handleOpenSOS();
                } else if (action === 'OPEN_VAULT') {
                  setActiveSubView('VAULT');
                } else if (action === 'SCAN_LINK') {
                  handleOpenScanType('LINK');
                } else if (action === 'SCAN_TEXT') {
                  handleOpenScanType('TEXT');
                }
              }}
            />
          ) : activeSubView === 'HOW_TO_USE' ? (
            <HowToUseScreen onBack={() => setActiveSubView('NONE')} />
          ) : activeSubView === 'GUIDE_REPLAY' ? (
            <InteractiveGuideScreen onComplete={() => setActiveSubView('NONE')} />
          ) : activeSubView === 'AUTO_PROTECTION' ? (
            <AutoProtectionScreen
              onBack={() => setActiveSubView('NONE')}
              onOpenDiagnostics={() => setActiveSubView('DIAGNOSTICS')}
            />
          ) : activeSubView === 'DIAGNOSTICS' ? (
            <DeveloperDiagnosticsScreen onBack={() => setActiveSubView('NONE')} />
          ) : activeSubView === 'THREAT_DETAIL' && selectedAlert ? (
            <ThreatDetailScreen
              alert={selectedAlert}
              onBack={() => {
                setSelectedAlert(null);
                setActiveSubView('NONE');
              }}
              onOpenSOS={handleOpenSOS}
              onCheckUrl={(url) => {
                setActiveScanType('LINK');
                setPrefillScanQuery(url);
                setLatestScanResult(null);
                setSelectedAlert(null);
                setActiveSubView('NONE');
                setActiveTab('scan');
              }}
              onCheckPhone={(phone) => {
                setActiveScanType('PHONE');
                setPrefillScanQuery(phone);
                setLatestScanResult(null);
                setSelectedAlert(null);
                setActiveSubView('NONE');
                setActiveTab('scan');
              }}
            />
          ) : activeSubView === 'PERMISSION_ONBOARDING' ? (
            <PermissionOnboardingScreen onComplete={() => setActiveSubView('NONE')} />
          ) : activeSubView === 'INTELLIGENCE' ? (
            <IntelligenceScreen onBack={() => setActiveSubView('NONE')} />
          ) : activeSubView === 'APP_UPDATES' ? (
            <AppUpdatesScreen onBack={() => setActiveSubView('NONE')} />
          ) : activeSubView === 'SETTINGS' ? (
            <SettingsScreen
              onOpenFamily={() => setActiveSubView('FAMILY')}
              onOpenVault={() => setActiveSubView('VAULT')}
              onOpenAssistant={() => setActiveSubView('ASSISTANT')}
              onOpenHowToUse={() => setActiveSubView('HOW_TO_USE')}
              onOpenGuide={() => setActiveSubView('GUIDE_REPLAY')}
              onOpenAutoProtection={() => setActiveSubView('AUTO_PROTECTION')}
              onOpenDiagnostics={() => setActiveSubView('DIAGNOSTICS')}
              onOpenSetPin={() => setIsSettingPinModal(true)}
              onOpenAppUpdates={() => setActiveSubView('APP_UPDATES')}
              onOpenSOS={handleOpenSOS}
            />
          ) : activeTab === 'home' ? (
            <HomeScreen
              onOpenScanType={handleOpenScanType}
              onOpenSOS={handleOpenSOS}
              onViewAlertDetails={handleViewAlertDetails}
              onOpenGuide={() => setActiveSubView('HOW_TO_USE')}
              onOpenHistory={() => setActiveSubView('HISTORY')}
              onOpenVault={() => setActiveSubView('VAULT')}
              onOpenFamily={() => setActiveSubView('FAMILY')}
              onOpenAssistant={() => setActiveSubView('ASSISTANT')}
              onOpenAutoProtection={() => setActiveSubView('AUTO_PROTECTION')}
            />
          ) : activeTab === 'scan' ? (
            latestScanResult ? (
              <AnalysisResultScreen
                result={latestScanResult}
                onBack={() => setLatestScanResult(null)}
                onOpenSOS={handleOpenSOS}
                onAskAssistant={(res) => {
                  const summary = `Explain this ${res.type} scan result (${res.riskLevel}, risk ${res.riskScore}%, category: ${res.scamCategory}). What should I do next?`;
                  setAssistantInitialPrompt(summary);
                  setLatestScanResult(null);
                  setActiveSubView('ASSISTANT');
                }}
              />
            ) : (
              <ScanScreen
                initialType={activeScanType}
                initialQuery={prefillScanQuery}
                sharedContent={incomingSharedItem}
                onScanComplete={(res) => {
                  setLatestScanResult(res);
                  setIncomingSharedItem(null);
                  setPrefillScanQuery('');
                }}
              />
            )
          ) : activeTab === 'sos' ? (
            <SOSScreen onBack={() => setActiveTab('home')} />
          ) : activeTab === 'protection' ? (
            <AutoProtectionScreen
              onBack={() => setActiveTab('home')}
              onOpenDiagnostics={() => setActiveSubView('DIAGNOSTICS')}
            />
          ) : activeTab === 'intel' ? (
            <AlertsScreen
              onViewDetails={handleViewAlertDetails}
              onOpenIntelligence={() => setActiveSubView('INTELLIGENCE')}
              onOpenHistory={() => setActiveSubView('HISTORY')}
            />
          ) : activeTab === 'hub' ? (
            <SettingsScreen
              onOpenFamily={() => setActiveSubView('FAMILY')}
              onOpenVault={() => setActiveSubView('VAULT')}
              onOpenAssistant={() => setActiveSubView('ASSISTANT')}
              onOpenHowToUse={() => setActiveSubView('HOW_TO_USE')}
              onOpenGuide={() => setActiveSubView('GUIDE_REPLAY')}
              onOpenAutoProtection={() => setActiveSubView('AUTO_PROTECTION')}
              onOpenDiagnostics={() => setActiveSubView('DIAGNOSTICS')}
              onOpenSetPin={() => setIsSettingPinModal(true)}
              onOpenAppUpdates={() => setActiveSubView('APP_UPDATES')}
              onOpenSOS={handleOpenSOS}
            />
          ) : null}
        </View>

        {/* Native 5-Tab Ergonomic Bottom Bar */}
        {activeSubView === 'NONE' && !latestScanResult && (
          <MobileTabBar
            activeTab={activeTab}
            onSelectTab={(tab) => {
              setActiveSubView('NONE');
              setActiveTab(tab);
            }}
          />
        )}

        {/* Language Selection Modal */}
        <Modal visible={langModalOpen} transparent animationType="fade">
          <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
            <View style={[styles.langModalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.langModalHeader}>
                <View style={[styles.langIconBox, { backgroundColor: colors.surface }]}>
                  <Ionicons name="language" size={20} color={colors.primaryLight} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.langModalTitle, { color: colors.text }]}>Select Language</Text>
                  <Text style={[styles.langModalSubtitle, { color: colors.textMuted }]}>
                    Choose your preferred Indian language
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setLangModalOpen(false)}>
                  <Ionicons name="close" size={22} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <View style={{ gap: 8, marginVertical: SPACING.md }}>
                {[
                  { code: 'en' as const, label: 'English', desc: 'Default System Language' },
                  { code: 'hi' as const, label: 'हिंदी (Hindi)', desc: 'डिजिटल सुरक्षा साथी' },
                  { code: 'gu' as const, label: 'ગુજરાતી (Gujarati)', desc: 'ડિજિટલ સુરક્ષા સાથી' },
                ].map((item) => {
                  const isSelected = language === item.code;
                  return (
                    <TouchableOpacity
                      key={item.code}
                      onPress={() => {
                        setLanguage(item.code);
                        setLangModalOpen(false);
                      }}
                      activeOpacity={0.75}
                      style={[
                        styles.langSelectCard,
                        {
                          backgroundColor: isSelected ? colors.primaryMuted : colors.surface,
                          borderColor: isSelected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.langOptionTitle,
                            { color: isSelected ? colors.primaryLight : colors.text, fontWeight: '800' },
                          ]}
                        >
                          {item.label}
                        </Text>
                        <Text style={[styles.langOptionDesc, { color: colors.textMuted }]}>
                          {item.desc}
                        </Text>
                      </View>
                      {isSelected && (
                        <Ionicons name="checkmark-circle" size={20} color={colors.primaryLight} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </MobileFrame>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <SecurityProvider>
            <MainAppContent />
          </SecurityProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  mainContent: {
    flex: 1,
    position: 'relative',
  },
  loadingCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 12,
    marginTop: 12,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  langModalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
  },
  langModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  langIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  langModalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  langModalSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  langSelectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  langOptionTitle: {
    fontSize: 13,
  },
  langOptionDesc: {
    fontSize: 10,
    marginTop: 2,
  },
  scamDetectModal: {
    width: '100%',
    maxWidth: 380,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 2,
  },
  scamModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: SPACING.sm,
  },
  scamIconBox: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scamModalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
});
