import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ActivityIndicator, Modal, TouchableOpacity } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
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
import { ScanType, SecurityAlert, AnalysisResult } from './src/types/security';
import { analyzeWithSurakshaNLP } from './src/services/ai/surakshaNLP';

type AuthViewType = 'LOGIN' | 'REGISTER' | 'PHONE_OTP' | 'FORGOT_PASSWORD';
type SubViewType = 'NONE' | 'VAULT' | 'HISTORY' | 'FAMILY' | 'ASSISTANT' | 'HOW_TO_USE' | 'GUIDE_REPLAY' | 'ALERTS_DETAIL';

const MainAppContent: React.FC = () => {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { hasCompletedOnboarding, completeOnboarding, latestScanResult, setLatestScanResult, alerts, language, setLanguage, t } = useSecurity();
  const { colors, isDark } = useTheme();

  // Navigation States
  const [authView, setAuthView] = useState<AuthViewType>('LOGIN');
  const [activeTab, setActiveTab] = useState<NativeTabType>('home');
  const [activeScanType, setActiveScanType] = useState<ScanType>('TEXT');
  const [activeSubView, setActiveSubView] = useState<SubViewType>('NONE');
  const [langModalOpen, setLangModalOpen] = useState(false);

  // Subview Title map
  const getSubViewTitle = () => {
    switch (activeSubView) {
      case 'VAULT':
        return { title: 'Evidence Locker', subtitle: 'Encrypted scam artifacts & reports' };
      case 'HISTORY':
        return { title: 'Scan History', subtitle: 'On-device forensic logs' };
      case 'FAMILY':
        return { title: 'Family Protection Circle', subtitle: 'Safeguard parents & elders' };
      case 'ASSISTANT':
        return { title: 'Suraksha AI Copilot', subtitle: 'Real-time anti-extortion advisor' };
      case 'HOW_TO_USE':
        return { title: 'User Help Guide', subtitle: 'Features & emergency workflows' };
      case 'GUIDE_REPLAY':
        return { title: 'Interactive Tour', subtitle: 'Onboarding walkthrough' };
      default:
        return { title: 'Details', subtitle: '' };
    }
  };

  if (authLoading) {
    return (
      <View style={[styles.loadingCenter, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primaryLight} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Loading Suraksha Heuristics...
        </Text>
      </View>
    );
  }

  // 1. Unauthenticated Gateway
  if (!isAuthenticated) {
    return (
      <MobileFrame>
        {authView === 'REGISTER' ? (
          <RegisterScreen onNavigateLogin={() => setAuthView('LOGIN')} />
        ) : authView === 'PHONE_OTP' ? (
          <PhoneOTPScreen onNavigateLogin={() => setAuthView('LOGIN')} />
        ) : authView === 'FORGOT_PASSWORD' ? (
          <ForgotPasswordScreen onNavigateLogin={() => setAuthView('LOGIN')} />
        ) : (
          <LoginScreen
            onNavigateRegister={() => setAuthView('REGISTER')}
            onNavigatePhoneOTP={() => setAuthView('PHONE_OTP')}
            onNavigateForgotPassword={() => setAuthView('FORGOT_PASSWORD')}
          />
        )}
      </MobileFrame>
    );
  }

  // 2. First-Time Interactive Guide
  if (!hasCompletedOnboarding) {
    return (
      <MobileFrame>
        <InteractiveGuideScreen onComplete={completeOnboarding} />
      </MobileFrame>
    );
  }

  // Navigation Handlers
  const handleOpenScanType = (type: ScanType) => {
    setActiveScanType(type);
    setLatestScanResult(null);
    setActiveSubView('NONE');
    setActiveTab('scan');
  };

  const handleOpenSOS = () => {
    setActiveSubView('NONE');
    setActiveTab('sos');
  };

  const handleViewAlertDetails = async (alert: SecurityAlert) => {
    const res = await analyzeWithSurakshaNLP(alert.summary, alert.sourceType);
    setLatestScanResult({
      ...res,
      scamCategory: alert.category,
      riskLevel: alert.riskLevel,
    });
    setActiveSubView('NONE');
    setActiveTab('scan');
  };

  const handleSelectHistoryScan = (result: AnalysisResult) => {
    setLatestScanResult(result);
    setActiveSubView('NONE');
    setActiveTab('scan');
  };

  const subviewInfo = getSubViewTitle();

  return (
    <MobileFrame>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />

        {/* Universal Native Mobile Header */}
        <MobileHeader
          isSubView={activeSubView !== 'NONE' || (activeTab === 'scan' && !!latestScanResult)}
          title={latestScanResult && activeTab === 'scan' ? 'Threat Dossier' : subviewInfo.title}
          subtitle={latestScanResult && activeTab === 'scan' ? 'AI Forensic Analysis' : subviewInfo.subtitle}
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
            setActiveSubView('NONE');
            setActiveTab('hub');
          }}
          onOpenHistory={() => {
            setActiveSubView('HISTORY');
          }}
          onOpenLanguage={() => setLangModalOpen(true)}
        />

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
            <AssistantScreen />
          ) : activeSubView === 'HOW_TO_USE' ? (
            <HowToUseScreen onBack={() => setActiveSubView('NONE')} />
          ) : activeSubView === 'GUIDE_REPLAY' ? (
            <InteractiveGuideScreen onComplete={() => setActiveSubView('NONE')} />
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
            />
          ) : activeTab === 'scan' ? (
            latestScanResult ? (
              <AnalysisResultScreen
                result={latestScanResult}
                onBack={() => setLatestScanResult(null)}
                onOpenSOS={handleOpenSOS}
              />
            ) : (
              <ScanScreen
                initialType={activeScanType}
                onScanComplete={(res) => setLatestScanResult(res)}
              />
            )
          ) : activeTab === 'sos' ? (
            <SOSScreen onBack={() => setActiveTab('home')} />
          ) : activeTab === 'intel' ? (
            <IntelligenceScreen />
          ) : activeTab === 'hub' ? (
            <SettingsScreen
              onOpenFamily={() => setActiveSubView('FAMILY')}
              onOpenVault={() => setActiveSubView('VAULT')}
              onOpenAssistant={() => setActiveSubView('ASSISTANT')}
              onOpenHowToUse={() => setActiveSubView('HOW_TO_USE')}
              onOpenGuide={() => setActiveSubView('GUIDE_REPLAY')}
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
                  { code: 'hi' as const, label: 'हिंदी (Hindi)', desc: 'राष्ट्रीय साइबर सुरक्षा इंटरफ़ेस' },
                  { code: 'gu' as const, label: 'ગુજરાતી (Gujarati)', desc: 'સાયબર સુરક્ષા ભાષા' },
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
    <ThemeProvider>
      <AuthProvider>
        <SecurityProvider>
          <MainAppContent />
        </SecurityProvider>
      </AuthProvider>
    </ThemeProvider>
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
});
