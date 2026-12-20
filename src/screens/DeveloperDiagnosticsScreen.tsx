import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import {
  getNativeDiagnostics,
  openNotificationAccessSettings,
  NativeDiagnostics,
  clearNativeStoredThreats,
} from '../services/native/notificationListenerModule';
import { processThreatEvent } from '../services/alerts/threatAlertManager';
import { getOfflineModelDiagnostics, OfflineModelStatus } from '../services/ai/offlineMLService';
import { useSecurity } from '../store/securityStore';

interface DeveloperDiagnosticsScreenProps {
  onBack: () => void;
}

export const DeveloperDiagnosticsScreen: React.FC<DeveloperDiagnosticsScreenProps> = ({ onBack }) => {
  const { colors, isDark } = useTheme();
  const { addAlert } = useSecurity();
  const [diagnostics, setDiagnostics] = useState<NativeDiagnostics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [modelStatus, setModelStatus] = useState<OfflineModelStatus | null>(null);
  const [testing, setTesting] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const [diag, mStatus] = await Promise.all([
        getNativeDiagnostics(),
        getOfflineModelDiagnostics(),
      ]);
      setDiagnostics(diag);
      setModelStatus(mStatus);

      // Check ML API Health
      try {
        const res = await fetch('http://localhost:4000/api/reports', { method: 'GET' });
        setApiOnline(res.ok);
      } catch {
        try {
          const res2 = await fetch('http://10.0.2.2:4000/api/reports', { method: 'GET' });
          setApiOnline(res2.ok);
        } catch {
          setApiOnline(false);
        }
      }
    } catch {
      // Ignored
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const handleTestWhatsAppScam = async () => {
    setTesting(true);
    try {
      const res = await processThreatEvent(
        {
          source: 'WhatsApp',
          text: 'Dear customer, your SBI YONO account will be blocked tonight. Update your KYC immediately at http://sbi-kyc-instant.top/verify to prevent stoppage of services.',
          timestamp: Date.now(),
          senderHint: '+91 98765 43210 (WhatsApp)',
        },
        {
          alwaysAnalyze: true,
          onNewAlert: (alert) => {
            addAlert(alert);
          },
        }
      );

      if (res) {
        Alert.alert(
          'Test Threat Detected',
          `Threat intercepted!\n\nCategory: ${res.result.scamCategory}\nRisk: ${res.result.riskLevel} (${res.result.riskScore}%)\nID: ${res.alert.id}`,
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert('Analysis Complete', 'Message was analyzed but did not trigger high risk threshold.');
      }
    } catch (e: any) {
      Alert.alert('Test Failed', e?.message || 'Error executing test.');
    } finally {
      setTesting(false);
      fetchStatus();
    }
  };

  const handleClearNativeThreats = async () => {
    await clearNativeStoredThreats();
    Alert.alert('Cleared', 'Native SharedPreferences threat queue cleared.');
    fetchStatus();
  };

  const formatTimestamp = (ts: number) => {
    if (!ts || ts === 0) return 'None recorded';
    return new Date(ts).toLocaleTimeString() + ' (' + new Date(ts).toLocaleDateString() + ')';
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchStatus(); }} tintColor={colors.primary} />}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={onBack} style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="arrow-back" size={16} color={colors.text} />
          <Text style={[styles.backBtnText, { color: colors.text }]}>Back</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>System Diagnostics</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Service & offline model health</Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <>
          {/* 1. Core Service Status Card */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardHeading, { color: colors.textSecondary }]}>NATIVE BACKGROUND SERVICE</Text>

            <View style={styles.statusRow}>
              <Text style={[styles.statusLabel, { color: colors.text }]}>Notification Listener Service:</Text>
              <View style={[styles.statusBadge, { backgroundColor: diagnostics?.isServiceConnected ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)' }]}>
                <Ionicons
                  name={diagnostics?.isServiceConnected ? 'checkmark-circle' : 'close-circle'}
                  size={14}
                  color={diagnostics?.isServiceConnected ? '#22c55e' : '#ef4444'}
                />
                <Text style={{ color: diagnostics?.isServiceConnected ? '#22c55e' : '#ef4444', fontSize: 11, fontWeight: '800' }}>
                  {diagnostics?.isServiceConnected ? 'CONNECTED' : 'DISCONNECTED'}
                </Text>
              </View>
            </View>

            <View style={styles.statusRow}>
              <Text style={[styles.statusLabel, { color: colors.text }]}>Notification Access Permission:</Text>
              <View style={[styles.statusBadge, { backgroundColor: diagnostics?.isPermissionGranted ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)' }]}>
                <Ionicons
                  name={diagnostics?.isPermissionGranted ? 'checkmark-circle' : 'alert-circle'}
                  size={14}
                  color={diagnostics?.isPermissionGranted ? '#22c55e' : '#f59e0b'}
                />
                <Text style={{ color: diagnostics?.isPermissionGranted ? '#22c55e' : '#f59e0b', fontSize: 11, fontWeight: '800' }}>
                  {diagnostics?.isPermissionGranted ? 'GRANTED' : 'NOT GRANTED'}
                </Text>
              </View>
            </View>

            <View style={styles.statusRow}>
              <Text style={[styles.statusLabel, { color: colors.text }]}>On-Device Offline AI Model:</Text>
              <View style={[styles.statusBadge, { backgroundColor: (modelStatus?.nativeOnnxReady || modelStatus?.portableModelReady) ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)' }]}>
                <Ionicons
                  name={modelStatus?.nativeOnnxReady || modelStatus?.portableModelReady ? 'hardware-chip' : 'alert-circle'}
                  size={14}
                  color={modelStatus?.nativeOnnxReady || modelStatus?.portableModelReady ? '#22c55e' : '#f59e0b'}
                />
                <Text style={{ color: modelStatus?.nativeOnnxReady || modelStatus?.portableModelReady ? '#22c55e' : '#f59e0b', fontSize: 11, fontWeight: '800' }}>
                  {modelStatus?.nativeOnnxReady ? 'ANDROID ONNX READY' : modelStatus?.portableModelReady ? 'JS PORTABLE ML READY' : 'HEURISTIC ONLY'}
                </Text>
              </View>
            </View>
            {modelStatus && (
              <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2, marginBottom: 6 }}>
                {modelStatus.version} • {modelStatus.architecture} ({modelStatus.loadedFrom})
              </Text>
            )}

            <View style={styles.statusRow}>
              <Text style={[styles.statusLabel, { color: colors.text }]}>Cloud Backend (OCR / STT / Gemini):</Text>
              <View style={[styles.statusBadge, { backgroundColor: apiOnline ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)' }]}>
                <Ionicons
                  name={apiOnline ? 'cloud-done' : 'cloud-offline'}
                  size={14}
                  color={apiOnline ? '#22c55e' : '#ef4444'}
                />
                <Text style={{ color: apiOnline ? '#22c55e' : '#ef4444', fontSize: 11, fontWeight: '800' }}>
                  {apiOnline ? 'ONLINE' : 'OFFLINE / FALLBACK'}
                </Text>
              </View>
            </View>

            {!diagnostics?.isPermissionGranted && (
              <TouchableOpacity
                onPress={openNotificationAccessSettings}
                style={[styles.actionBtn, { backgroundColor: colors.warning, marginTop: 8 }]}
              >
                <Ionicons name="settings" size={14} color="#ffffff" />
                <Text style={styles.actionBtnText}>Open Android Notification Access</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* 2. Package Monitoring Config */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardHeading, { color: colors.textSecondary }]}>SUPPORTED APP LISTENERS</Text>

            <View style={styles.statusRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="logo-whatsapp" size={16} color="#25D366" />
                <Text style={[styles.statusLabel, { color: colors.text }]}>WhatsApp (com.whatsapp):</Text>
              </View>
              <Text style={{ color: diagnostics?.whatsappEnabled ? '#22c55e' : colors.textMuted, fontWeight: '700' }}>
                {diagnostics?.whatsappEnabled ? 'MONITORED' : 'PAUSED'}
              </Text>
            </View>

            <View style={styles.statusRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="paper-plane" size={16} color="#2CA5E0" />
                <Text style={[styles.statusLabel, { color: colors.text }]}>Telegram (org.telegram.messenger):</Text>
              </View>
              <Text style={{ color: diagnostics?.telegramEnabled ? '#22c55e' : colors.textMuted, fontWeight: '700' }}>
                {diagnostics?.telegramEnabled ? 'MONITORED' : 'PAUSED'}
              </Text>
            </View>

            <View style={styles.statusRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="mail" size={16} color="#f59e0b" />
                <Text style={[styles.statusLabel, { color: colors.text }]}>SMS Messaging:</Text>
              </View>
              <Text style={{ color: diagnostics?.smsEnabled ? '#22c55e' : colors.textMuted, fontWeight: '700' }}>
                {diagnostics?.smsEnabled ? 'ACTIVE' : 'PAUSED'}
              </Text>
            </View>
          </View>

          {/* 3. Event History & Metrics */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardHeading, { color: colors.textSecondary }]}>LATEST REAL-TIME TELEMETRY</Text>

            <View style={styles.telemetryItem}>
              <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>Last Intercepted Notification:</Text>
              <Text style={[styles.telemetryValue, { color: colors.text }]}>
                {formatTimestamp(diagnostics?.lastNotificationTimestamp || 0)}
              </Text>
            </View>

            <View style={styles.telemetryItem}>
              <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>Last ML Analysis:</Text>
              <Text style={[styles.telemetryValue, { color: colors.text }]}>
                {formatTimestamp(diagnostics?.lastAnalysisTimestamp || 0)}
              </Text>
            </View>

            <View style={styles.telemetryItem}>
              <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>Last Threat ID:</Text>
              <Text style={[styles.telemetryValue, { color: colors.primaryLight }]}>
                {diagnostics?.lastThreatId || 'None'}
              </Text>
            </View>

            <View style={styles.telemetryItem}>
              <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>Last Risk & Category:</Text>
              <Text style={[styles.telemetryValue, { color: colors.danger }]}>
                {diagnostics?.lastCategory ? `${diagnostics.lastCategory} (${diagnostics.lastRisk})` : 'None'}
              </Text>
            </View>

            <View style={styles.telemetryItem}>
              <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>Native Total Threats Stored:</Text>
              <Text style={[styles.telemetryValue, { color: colors.text }]}>
                {diagnostics?.totalThreatsBlocked || 0} threats
              </Text>
            </View>
          </View>

          {/* 4. Action / Test Buttons */}
          <View style={{ gap: 8, marginTop: 4 }}>
            <TouchableOpacity
              onPress={handleTestWhatsAppScam}
              disabled={testing}
              style={[styles.actionBtn, { backgroundColor: colors.primary }]}
            >
              {testing ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="play-circle" size={16} color="#ffffff" />
                  <Text style={styles.actionBtnText}>Test WhatsApp Scam Pipeline</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleClearNativeThreats}
              style={[styles.actionBtn, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}
            >
              <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
              <Text style={[styles.actionBtnText, { color: colors.textMuted }]}>Clear Native Threat Queue</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
    paddingBottom: 100,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  backBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    marginBottom: SPACING.sm,
  },
  cardHeading: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  telemetryItem: {
    paddingVertical: 4,
  },
  telemetryLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  telemetryValue: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 1,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: RADIUS.lg,
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
});
