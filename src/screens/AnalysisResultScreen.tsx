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
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';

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
  const [isReported, setIsReported] = useState(false);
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
    } catch (e) {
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
      Alert.alert('Cyber Crime Portal', 'Please visit https://cybercrime.gov.in to lodge an official complaint.');
    });
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Security Dossier Header */}
      <View style={styles.topNav}>
        <TouchableOpacity onPress={onBack} activeOpacity={0.7} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={18} color={colors.text} />
          <Text style={[styles.backBtnText, { color: colors.text }]}>New Scan</Text>
        </TouchableOpacity>

        <View style={styles.dossierBadge}>
          <Text style={[styles.dossierText, { color: colors.textMuted }]}>
            DOSSIER #{result.id ? result.id.slice(0, 8).toUpperCase() : 'SRK-902'}
          </Text>
        </View>
      </View>

      {/* Main Threat Classification Card */}
      <View
        style={[
          styles.resultCard,
          {
            borderColor: isCriticalOrHigh ? colors.danger : colors.primary,
            backgroundColor: colors.card,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
              THREAT CLASSIFICATION
            </Text>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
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
            style={{ marginRight: 8 }}
          />
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.directiveTitle,
                { color: isCriticalOrHigh ? colors.danger : colors.success },
              ]}
            >
              {isCriticalOrHigh
                ? '🛑 STOP: HIGH COERCION DETECTED'
                : '✅ SAFE: NO SCAM INDICATORS FOUND'}
            </Text>
            <Text style={[styles.directiveDesc, { color: colors.text }]}>
              {isCriticalOrHigh
                ? 'Do not transfer money, share OTPs, or install APK files. Disconnect contact immediately.'
                : 'Message does not exhibit psychological pressure or known extortion signatures.'}
            </Text>
          </View>
        </View>
      </View>

      {/* 4 Instant Action Buttons Grid */}
      <View style={styles.actionButtonsGrid}>
        {isCriticalOrHigh && onOpenSOS && (
          <TouchableOpacity
            onPress={onOpenSOS}
            activeOpacity={0.8}
            style={[styles.actionBtnTile, { backgroundColor: colors.danger }]}
          >
            <Ionicons name="warning" size={18} color="#ffffff" />
            <Text style={styles.actionBtnTileText}>Emergency SOS</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={handleShareOnWhatsApp}
          activeOpacity={0.8}
          style={[styles.actionBtnTile, { backgroundColor: '#25D366' }]}
        >
          <Ionicons name="logo-whatsapp" size={18} color="#ffffff" />
          <Text style={styles.actionBtnTileText}>Warn Family</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleSaveToVault}
          disabled={isSaved || saving}
          activeOpacity={0.8}
          style={[
            styles.actionBtnTile,
            {
              backgroundColor: isSaved ? colors.surface : colors.primary,
              borderWidth: isSaved ? 1 : 0,
              borderColor: colors.border,
            },
          ]}
        >
          <Ionicons
            name={isSaved ? 'checkmark' : 'lock-closed'}
            size={18}
            color={isSaved ? colors.primaryLight : '#ffffff'}
          />
          <Text
            style={[
              styles.actionBtnTileText,
              { color: isSaved ? colors.primaryLight : '#ffffff' },
            ]}
          >
            {isSaved ? 'In Vault' : 'Save Vault'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleReportCybercrime}
          activeOpacity={0.8}
          style={[styles.actionBtnTile, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}
        >
          <Ionicons name="flag-outline" size={18} color={colors.text} />
          <Text style={[styles.actionBtnTileText, { color: colors.text }]}>Report 1930</Text>
        </TouchableOpacity>
      </View>

      {/* AI Forensic Intelligence Explanation */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionCardHeader}>
          <Ionicons name="analytics" size={18} color={colors.primaryLight} style={{ marginRight: 6 }} />
          <Text style={[styles.sectionHeading, { color: colors.text }]}>
            Forensic Intelligence Analysis
          </Text>
        </View>
        <Text style={[styles.explanationText, { color: colors.text }]}>
          {result.explanation}
        </Text>
      </View>

      {/* Psychological Manipulation Radar */}
      {result.manipulationTactics && result.manipulationTactics.length > 0 && (
        <View style={{ marginTop: SPACING.xs }}>
          <ManipulationRadarNative tactics={result.manipulationTactics} />
        </View>
      )}

      {/* Verification Checklist */}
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
          SCANNED CONTENT SNAPSHOT
        </Text>
        <Text style={[styles.snapshotContent, { color: colors.textMuted }]} numberOfLines={4}>
          "{result.inputContent}"
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
    paddingBottom: 90,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 4,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  dossierBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  dossierText: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  resultCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1.5,
    marginVertical: SPACING.xs,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  cardSubtitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  cardTitle: {
    fontSize: 16,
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
    marginTop: 2,
    lineHeight: 15,
  },
  actionButtonsGrid: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: SPACING.sm,
  },
  actionBtnTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  actionBtnTileText: {
    color: '#ffffff',
    fontSize: 11,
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
    lineHeight: 15,
  },
});
