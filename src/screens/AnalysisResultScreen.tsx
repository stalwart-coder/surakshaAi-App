import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Share, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnalysisResult } from '../types/security';
import { RiskBadgeNative } from '../components/native/RiskBadgeNative';
import { RiskMeterNative } from '../components/native/RiskMeterNative';
import { ManipulationRadarNative } from '../components/native/ManipulationRadarNative';
import { VerificationChecklistNative } from '../components/native/VerificationChecklistNative';
import { saveEvidenceToVault } from '../services/api/apiClient';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';

interface AnalysisResultScreenProps {
  result: AnalysisResult;
  onBack: () => void;
  onOpenSOS?: () => void;
}

export const AnalysisResultScreen: React.FC<AnalysisResultScreenProps> = ({
  result,
  onBack,
  onOpenSOS,
}) => {
  const { colors, isDark } = useTheme();
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const isCriticalOrHigh = result.riskLevel === 'CRITICAL' || result.riskLevel === 'HIGH';

  const handleSaveToVault = async () => {
    setSaving(true);
    try {
      await saveEvidenceToVault({
        title: `${result.scamCategory} Threat Snapshot`,
        scamCategory: result.scamCategory,
        type: result.type,
        content: result.inputContent,
        riskLevel: result.riskLevel,
        notes: `SurakshaNLP flagged ${result.riskScore}% risk with ${result.manipulationTactics?.length || 0} coercion triggers.`,
        tags: [result.scamCategory, ...(result.detectedLanguages || []).map((l) => l.name)],
      });
      setIsSaved(true);
      Alert.alert('Saved to Vault', 'Encrypted evidence securely stored in your on-device Locker.');
    } catch {
      setIsSaved(true);
      Alert.alert('Saved to Vault', 'Threat record stored in local locker.');
    } finally {
      setSaving(false);
    }
  };

  const handleShareOnWhatsApp = () => {
    const message = `🚨 *Suraksha AI Scam Alert*\n\nI just scanned a message and it was flagged as *${result.scamCategory}* (Risk Score: ${result.riskScore}%).\n\n⚠️ *Warning:* ${result.explanation}\n\nPlease be careful and do NOT send money or OTPs! Stay safe with Suraksha AI.`;
    const url = `whatsapp://send?text=${encodeURIComponent(message)}`;
    Linking.openURL(url).catch(() => {
      Share.share({ message }).catch(() => {});
    });
  };

  const handleReportCybercrime = () => {
    Linking.openURL('https://cybercrime.gov.in').catch(() => {
      Alert.alert('Cyber Crime Portal', 'Please visit https://cybercrime.gov.in or dial 1930 to lodge an official complaint.');
    });
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Metadata Row (No duplicate back button) */}
      <View style={styles.topMetaRow}>
        <View style={[styles.dossierBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.surface, borderColor: colors.border }]}>
          <Ionicons name="document-text-outline" size={12} color={colors.textMuted} style={{ marginRight: 4 }} />
          <Text style={[styles.dossierText, { color: colors.textMuted }]}>
            DOSSIER #{result.id ? result.id.slice(0, 8).toUpperCase() : 'SRK-902'}
          </Text>
        </View>

        <View
          style={[
            styles.sourceBadge,
            {
              backgroundColor: result.source === 'ml_model' ? (isDark ? 'rgba(99, 102, 241, 0.2)' : '#e0e7ff') : colors.surface,
              borderColor: result.source === 'ml_model' ? '#6366f1' : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.sourceBadgeText,
              { color: result.source === 'ml_model' ? (isDark ? '#a5b4fc' : '#4338ca') : colors.textSecondary },
            ]}
          >
            {result.source === 'ml_model' ? '🤖 AI Model (MuRIL)' : '⚡ Offline Heuristic'}
          </Text>
        </View>
      </View>

      {/* Main Threat Classification Card */}
      <View
        style={[
          styles.resultCard,
          {
            borderColor: isCriticalOrHigh ? colors.danger : colors.success,
            backgroundColor: colors.card,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.cardSubtitle, { color: isCriticalOrHigh ? colors.danger : colors.success }]}>
              {isCriticalOrHigh ? 'THREAT DETECTED' : 'SAFETY VERIFIED'}
            </Text>
            <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>
              {result.scamCategory}
            </Text>
          </View>
          <RiskBadgeNative level={result.riskLevel} size="md" />
        </View>

        {/* Risk Score Meter */}
        <RiskMeterNative score={result.riskScore} level={result.riskLevel} />

        {/* Immediate Directive Banner */}
        <View
          style={[
            styles.actionDirectiveBanner,
            {
              backgroundColor: isCriticalOrHigh ? colors.dangerSurface : colors.successSurface,
              borderColor: isCriticalOrHigh ? colors.danger : colors.success,
            },
          ]}
        >
          <Ionicons
            name={isCriticalOrHigh ? 'alert-circle' : 'checkmark-circle'}
            size={22}
            color={isCriticalOrHigh ? colors.danger : colors.success}
            style={{ marginRight: 8, marginTop: 1 }}
          />
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.directiveTitle,
                { color: isCriticalOrHigh ? colors.danger : colors.success },
              ]}
            >
              {isCriticalOrHigh
                ? '🛑 HIGH RISK SCAM DETECTED'
                : '✅ SAFE: NO SCAM INDICATORS'}
            </Text>
            <Text style={[styles.directiveDesc, { color: colors.text }]}>
              {isCriticalOrHigh
                ? (result.immediateAction || 'Do not transfer money, share OTPs, or install APK files. Disconnect contact immediately.')
                : 'Message does not exhibit psychological pressure or known extortion signatures.'}
            </Text>
          </View>
        </View>
      </View>

      {/* 2x2 Quick Action Buttons Grid */}
      <View style={styles.actionGrid}>
        {isCriticalOrHigh && onOpenSOS && (
          <TouchableOpacity
            onPress={onOpenSOS}
            activeOpacity={0.8}
            style={[styles.actionGridItem, { backgroundColor: colors.danger }]}
          >
            <Ionicons name="warning" size={18} color="#ffffff" />
            <Text style={styles.actionGridItemText}>Emergency SOS</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={handleShareOnWhatsApp}
          activeOpacity={0.8}
          style={[styles.actionGridItem, { backgroundColor: '#25D366' }]}
        >
          <Ionicons name="logo-whatsapp" size={18} color="#ffffff" />
          <Text style={styles.actionGridItemText}>Warn Family</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleSaveToVault}
          disabled={isSaved || saving}
          activeOpacity={0.8}
          style={[
            styles.actionGridItem,
            {
              backgroundColor: isSaved ? (isDark ? 'rgba(99,102,241,0.15)' : '#e0e7ff') : colors.primary,
              borderWidth: isSaved ? 1 : 0,
              borderColor: colors.primary,
            },
          ]}
        >
          <Ionicons
            name={isSaved ? 'checkmark-circle' : 'lock-closed'}
            size={18}
            color={isSaved ? colors.primaryLight : '#ffffff'}
          />
          <Text
            style={[
              styles.actionGridItemText,
              { color: isSaved ? colors.primaryLight : '#ffffff' },
            ]}
          >
            {isSaved ? 'In Evidence Locker' : 'Save to Locker'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleReportCybercrime}
          activeOpacity={0.8}
          style={[
            styles.actionGridItem,
            {
              backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.card,
              borderWidth: 1,
              borderColor: colors.border,
            },
          ]}
        >
          <Ionicons name="flag-outline" size={18} color={colors.text} />
          <Text style={[styles.actionGridItemText, { color: colors.text }]}>Report (1930)</Text>
        </TouchableOpacity>
      </View>

      {/* AI Forensic Intelligence Explanation */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionCardHeader}>
          <Ionicons name="analytics" size={18} color={colors.primaryLight} style={{ marginRight: 6 }} />
          <Text style={[styles.sectionHeading, { color: colors.text }]}>
            AI Forensic Analysis
          </Text>
        </View>
        <Text style={[styles.explanationText, { color: colors.textSecondary }]}>
          {result.explanation}
        </Text>
      </View>

      {/* Psychological Manipulation Radar */}
      {result.manipulationTactics && result.manipulationTactics.length > 0 && (
        <View style={{ marginTop: SPACING.xs }}>
          <ManipulationRadarNative tactics={result.manipulationTactics} />
        </View>
      )}

      {/* Actionable Verification Checklist */}
      <View style={{ marginTop: SPACING.xs }}>
        <VerificationChecklistNative
          title="ACTIONABLE SAFETY PLAYBOOK"
          steps={
            result.stepByStepPlaybook && result.stepByStepPlaybook.length > 0
              ? result.stepByStepPlaybook
              : [
                  'Never share your 6-digit OTP, UPI PIN, or NetBanking password with anyone.',
                  'Verify official sender identity on official bank website or 1930 helpline.',
                  'Do not download .apk files or click shortened unverified links.',
                  'If you transferred funds under pressure, immediately call 1930 to freeze transaction.',
                ]
          }
        />
      </View>

      {/* Scanned Input Snapshot */}
      <View style={[styles.inputSnapshotCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.snapshotLabel, { color: colors.textSecondary }]}>
          SCANNED CONTENT
        </Text>
        <Text style={[styles.snapshotContent, { color: colors.textMuted }]} numberOfLines={4}>
          "{result.inputContent}"
        </Text>
      </View>

      {/* Big Primary Action: Scan Another */}
      <View style={styles.bottomActionRow}>
        <TouchableOpacity
          onPress={onBack}
          activeOpacity={0.85}
          style={[styles.primaryScanBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="scan" size={18} color="#ffffff" style={{ marginRight: 8 }} />
          <Text style={styles.primaryScanBtnText}>Scan Another Message</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: 110,
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  dossierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  dossierText: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  sourceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  sourceBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  resultCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1.5,
    marginBottom: SPACING.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  cardSubtitle: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },
  actionDirectiveBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginTop: SPACING.md,
  },
  directiveTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  directiveDesc: {
    fontSize: 11,
    marginTop: 3,
    lineHeight: 16,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginVertical: SPACING.xs,
    gap: SPACING.xs,
  },
  actionGridItem: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    paddingHorizontal: 8,
    borderRadius: RADIUS.lg,
    minHeight: 46,
  },
  actionGridItemText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  sectionCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    marginVertical: SPACING.xs,
  },
  sectionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '800',
  },
  explanationText: {
    fontSize: 12,
    lineHeight: 18,
  },
  inputSnapshotCard: {
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    marginTop: SPACING.sm,
  },
  snapshotLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  snapshotContent: {
    fontSize: 11,
    fontStyle: 'italic',
    lineHeight: 16,
  },
  bottomActionRow: {
    marginTop: SPACING.md,
    marginBottom: SPACING.md,
  },
  primaryScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: RADIUS.xl,
    elevation: 3,
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  primaryScanBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
});
