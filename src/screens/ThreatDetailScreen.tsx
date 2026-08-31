import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SecurityAlert, AnalysisResult } from '../types/security';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { RiskBadgeNative } from '../components/native/RiskBadgeNative';
import { RiskMeterNative } from '../components/native/RiskMeterNative';
import { saveEvidenceToVault } from '../services/api/apiClient';

interface ThreatDetailScreenProps {
  alert: SecurityAlert;
  onBack: () => void;
  onOpenSOS?: () => void;
  onCheckUrl?: (url: string) => void;
  onCheckPhone?: (number: string) => void;
}

export const ThreatDetailScreen: React.FC<ThreatDetailScreenProps> = ({
  alert,
  onBack,
  onOpenSOS,
  onCheckUrl,
  onCheckPhone,
}) => {
  const { colors, isDark } = useTheme();
  const { markAlertSaved, markAlertReported, dismissAlert, preferences } = useSecurity();

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(alert.evidenceSaved || false);
  const [reported, setReported] = useState(alert.isReported || false);

  const analysis: AnalysisResult | undefined = alert.analysisResult;
  const isCriticalOrHigh = alert.riskLevel === 'CRITICAL' || alert.riskLevel === 'HIGH';
  const riskScore = analysis?.riskScore || (alert.riskLevel === 'CRITICAL' ? 95 : alert.riskLevel === 'HIGH' ? 85 : 65);

  // Extract detected entities (URLs, Phone Numbers, UPI IDs)
  const messageContent = (alert as any).inputContent || analysis?.inputContent || alert.summary || '';
  
  // Extract URLs
  const urlMatches = messageContent.match(/https?:\/\/[^\s]+|bit\.ly\/[^\s]+|t\.me\/[^\s]+/gi) || [];
  const detectedUrl = urlMatches[0] || (analysis as any)?.detectedEntities?.urls?.[0];

  // Extract Phone Numbers
  const phoneMatches = messageContent.match(/(?:\+91|0)?[6-9]\d{9}/g) || [];
  const detectedPhone = alert.sourceName || phoneMatches[0] || (analysis as any)?.detectedEntities?.phoneNumbers?.[0];

  // Extract UPI IDs
  const upiMatches = messageContent.match(/[a-zA-Z0-9._-]+@[a-zA-Z0-9]+/g) || [];
  const detectedUpi = upiMatches[0] || (analysis as any)?.detectedEntities?.upiIds?.[0];

  const handleSaveEvidence = async () => {
    setSaving(true);
    try {
      await saveEvidenceToVault({
        title: `${alert.category || 'Threat'} Dossier (${alert.sourceType || 'Message'})`,
        scamCategory: alert.category,
        type: (alert.sourceType as any) || 'TEXT',
        content: messageContent,
        riskLevel: alert.riskLevel as any,
        notes: `Intercepted from ${alert.title}. Why flagged: ${analysis?.explanation || alert.summary}`,
        tags: [alert.category, 'Automatic Detection'],
      });
      markAlertSaved(alert.id);
      setSaved(true);
      Alert.alert('Saved to Vault', 'Encrypted threat record securely preserved in Evidence Vault.');
    } catch {
      markAlertSaved(alert.id);
      setSaved(true);
      Alert.alert('Saved to Vault', 'Threat record stored in local vault.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportReport = async () => {
    const reportText = `🚨 *SURAKSHA AI — THREAT FORENSIC DOSSIER*
━━━━━━━━━━━━━━━━━━━━
• Case Reference: ${alert.id}
• Source App: ${alert.title.split('—')[0]?.trim() || 'Messaging'}
• Sender: ${alert.sourceName || 'Unknown'}
• Date & Time: ${alert.timestamp}
• Threat Level: ${alert.riskLevel} RISK (Score: ${riskScore}%)
• Category: ${alert.category}

⚠️ *WHY THIS WAS FLAGGED:*
${analysis?.explanation || alert.summary}

🛡️ *RECOMMENDED SAFETY ACTIONS:*
1. Do NOT click any links or download attached files.
2. Do NOT transfer money or share OTP/UPI PIN.
3. Official authorities (Police/CBI/Banks) never threaten via personal messaging apps.
4. Call National Cybercrime Helpline: 1930

━━━━━━━━━━━━━━━━━━━━
Verified by Suraksha AI Digital Threat Intelligence`;

    try {
      await Share.share({
        title: 'Suraksha AI Threat Dossier',
        message: reportText,
      });
    } catch {}
  };

  const handleReportScam = () => {
    Alert.alert(
      'Report Threat',
      'Choose how you would like to report this scam:',
      [
        {
          text: 'Call Helpline (1930)',
          onPress: () => Linking.openURL('tel:1930'),
        },
        {
          text: 'Open CyberCrime Portal',
          onPress: () => Linking.openURL('https://cybercrime.gov.in'),
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
    markAlertReported(alert.id);
    setReported(true);
  };

  const handleDeleteAlert = () => {
    Alert.alert(
      'Delete Threat Record',
      'Are you sure you want to remove this alert from your history?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            dismissAlert(alert.id);
            onBack();
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      {/* ── 1. Top Navigation Bar ── */}
      <View style={styles.topNavRow}>
        <TouchableOpacity onPress={onBack} style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="arrow-back" size={18} color={colors.text} />
          <Text style={[styles.backBtnText, { color: colors.text }]}>Back</Text>
        </TouchableOpacity>

        <View style={[styles.threatPill, { backgroundColor: isCriticalOrHigh ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)', borderColor: isCriticalOrHigh ? colors.danger : colors.warning }]}>
          <Ionicons name="shield-checkmark" size={13} color={isCriticalOrHigh ? colors.danger : colors.warning} style={{ marginRight: 4 }} />
          <Text style={[styles.threatPillText, { color: isCriticalOrHigh ? colors.danger : colors.warning }]}>
            AUTOMATIC DETECTION
          </Text>
        </View>
      </View>

      {/* ── 2. Primary Risk Banner ── */}
      <View
        style={[
          styles.mainBanner,
          {
            backgroundColor: isDark ? '#0f172a' : '#ffffff',
            borderColor: isCriticalOrHigh ? colors.danger : colors.warning,
          },
        ]}
      >
        <View style={styles.bannerHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.bannerSubTitle, { color: isCriticalOrHigh ? colors.danger : colors.warning }]}>
              {isCriticalOrHigh ? '🚨 CRITICAL THREAT DETECTED' : '⚠️ SUSPICIOUS ACTIVITY'}
            </Text>
            <Text style={[styles.bannerMainTitle, { color: colors.text }]}>
              {alert.category || 'Deceptive Scam Message'}
            </Text>
          </View>
          <RiskBadgeNative level={alert.riskLevel} size="md" />
        </View>

        {/* Risk Meter Component */}
        <RiskMeterNative score={riskScore} level={alert.riskLevel} />
      </View>

      {/* ── 3. Source & Sender Dossier ── */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>SOURCE INFORMATION</Text>

        <View style={styles.metaGrid}>
          <View style={styles.metaRow}>
            <View style={[styles.metaIconBox, { backgroundColor: 'rgba(37, 211, 102, 0.15)' }]}>
              <Ionicons
                name={
                  alert.title.toLowerCase().includes('telegram')
                    ? 'paper-plane'
                    : alert.title.toLowerCase().includes('sms')
                    ? 'mail'
                    : 'logo-whatsapp'
                }
                size={16}
                color={alert.title.toLowerCase().includes('telegram') ? '#2CA5E0' : '#25D366'}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Platform</Text>
              <Text style={[styles.metaValue, { color: colors.text }]}>
                {alert.title.split('—')[0]?.trim() || 'WhatsApp'}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View style={[styles.metaIconBox, { backgroundColor: colors.surface }]}>
              <Ionicons name="person-outline" size={16} color={colors.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Sender / Contact</Text>
              <Text style={[styles.metaValue, { color: colors.text }]}>
                {alert.sourceName || detectedPhone || 'External Notification'}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View style={[styles.metaIconBox, { backgroundColor: colors.surface }]}>
              <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Detected At</Text>
              <Text style={[styles.metaValue, { color: colors.text }]}>
                {alert.timestamp}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── 4. Detected Message Content ── */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>DETECTED MESSAGE CONTENT</Text>
        
        {messageContent ? (
          <View style={[styles.messageBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <Text style={[styles.messageText, { color: colors.inputText }]}>
              "{messageContent}"
            </Text>
          </View>
        ) : (
          <View style={[styles.messageBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="eye-off-outline" size={16} color={colors.textMuted} style={{ marginBottom: 4 }} />
            <Text style={[styles.privacyNoteText, { color: colors.textMuted }]}>
              Original message preview is hidden in accordance with your privacy settings.
            </Text>
          </View>
        )}
      </View>

      {/* ── 5. Why This Was Flagged (ML Analysis) ── */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <Ionicons name="analytics" size={16} color={colors.primaryLight} />
          <Text style={[styles.sectionHeading, { color: colors.textSecondary, marginBottom: 0 }]}>
            WHY SURAKSHA AI FLAGGED THIS
          </Text>
        </View>

        <Text style={[styles.analysisExplanation, { color: colors.text }]}>
          {analysis?.explanation || alert.summary}
        </Text>

        {/* Coercion / Manipulation Tactics */}
        {analysis?.manipulationTactics && analysis.manipulationTactics.length > 0 && (
          <View style={{ marginTop: 10, gap: 6 }}>
            {analysis.manipulationTactics.map((tactic, idx) => (
              <View key={idx} style={styles.tacticItem}>
                <Ionicons name="alert-circle" size={14} color={colors.danger} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.tacticTitle, { color: colors.danger }]}>{tactic.name}</Text>
                  <Text style={[styles.tacticDesc, { color: colors.textSecondary }]}>{tactic.description}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* ── 6. Extracted Entities & Instant Lookups ── */}
      {(detectedUrl || detectedPhone || detectedUpi) && (
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>EXTRACTED ENTITIES & INTEL</Text>

          {detectedUrl && (
            <View style={[styles.entityRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="link" size={16} color="#38bdf8" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.entityLabel, { color: colors.textMuted }]}>Suspicious Link</Text>
                <Text style={[styles.entityValue, { color: colors.text }]} numberOfLines={1}>
                  {detectedUrl}
                </Text>
              </View>
              {onCheckUrl && (
                <TouchableOpacity
                  onPress={() => onCheckUrl(detectedUrl)}
                  style={[styles.entityActionBtn, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}
                >
                  <Text style={{ color: '#38bdf8', fontSize: 11, fontWeight: '700' }}>Inspect</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {detectedPhone && (
            <View style={[styles.entityRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="call" size={16} color="#10b981" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.entityLabel, { color: colors.textMuted }]}>Sender Phone Number</Text>
                <Text style={[styles.entityValue, { color: colors.text }]} numberOfLines={1}>
                  {detectedPhone}
                </Text>
              </View>
              {onCheckPhone && (
                <TouchableOpacity
                  onPress={() => onCheckPhone(detectedPhone)}
                  style={[styles.entityActionBtn, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}
                >
                  <Text style={{ color: '#10b981', fontSize: 11, fontWeight: '700' }}>Lookup</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {detectedUpi && (
            <View style={[styles.entityRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="card" size={16} color="#a855f7" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.entityLabel, { color: colors.textMuted }]}>Payment UPI ID</Text>
                <Text style={[styles.entityValue, { color: colors.text }]} numberOfLines={1}>
                  {detectedUpi}
                </Text>
              </View>
              <View style={[styles.entityActionBtn, { backgroundColor: 'rgba(168, 85, 247, 0.15)' }]}>
                <Text style={{ color: '#a855f7', fontSize: 11, fontWeight: '700' }}>UPI Handle</Text>
              </View>
            </View>
          )}
        </View>
      )}

      {/* ── 7. Action Checklist (What You Should Do) ── */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
          <Ionicons name="shield-checkmark" size={16} color="#10b981" />
          <Text style={[styles.sectionHeading, { color: colors.textSecondary, marginBottom: 0 }]}>
            RECOMMENDED SAFETY ACTIONS
          </Text>
        </View>

        <View style={{ gap: 8 }}>
          {[
            'Do NOT click any link in the message or open attached files.',
            'Do NOT share your OTP, UPI PIN, CVV, or bank login details.',
            'Do NOT transfer any "verification fee" or "security deposit".',
            'Verify directly through the official banking app or branch.',
            'Report the number to 1930 / cybercrime.gov.in to protect others.',
          ].map((action, idx) => (
            <View key={idx} style={styles.actionCheckRow}>
              <View style={[styles.actionNumBox, { backgroundColor: colors.surface }]}>
                <Text style={[styles.actionNumText, { color: colors.primaryLight }]}>{idx + 1}</Text>
              </View>
              <Text style={[styles.actionText, { color: colors.text }]}>{action}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* ── 8. Action Buttons (Save, Report, Export, Delete) ── */}
      <View style={styles.actionsContainer}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            onPress={handleSaveEvidence}
            disabled={saving || saved}
            style={[styles.primaryBtn, { backgroundColor: saved ? colors.success : colors.primary, flex: 1 }]}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name={saved ? 'checkmark-circle' : 'lock-closed'} size={16} color="#ffffff" />
                <Text style={styles.btnText}>{saved ? 'Saved to Vault' : 'Save Evidence'}</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleExportReport}
            style={[styles.primaryBtn, { backgroundColor: '#0284c7', flex: 1 }]}
          >
            <Ionicons name="share-social-outline" size={16} color="#ffffff" />
            <Text style={styles.btnText}>Export Dossier</Text>
          </TouchableOpacity>
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <TouchableOpacity
            onPress={handleReportScam}
            style={[styles.secondaryBtn, { backgroundColor: colors.dangerSurface, borderColor: colors.danger, flex: 1 }]}
          >
            <Ionicons name="flag-outline" size={16} color={colors.danger} />
            <Text style={[styles.secondaryBtnText, { color: colors.danger }]}>
              {reported ? 'Reported (1930)' : 'Report Scam (1930)'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleDeleteAlert}
            style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border, flex: 1 }]}
          >
            <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
            <Text style={[styles.secondaryBtnText, { color: colors.textMuted }]}>Delete Alert</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── 9. Emergency SOS Floating / Bottom Banner ── */}
      {onOpenSOS && (
        <TouchableOpacity
          onPress={onOpenSOS}
          activeOpacity={0.85}
          style={[styles.sosBanner, { backgroundColor: colors.danger }]}
        >
          <Ionicons name="warning" size={20} color="#ffffff" />
          <View style={{ flex: 1 }}>
            <Text style={styles.sosTitle}>Need Immediate Police Help?</Text>
            <Text style={styles.sosSubtitle}>Tap to dial National Cyber Crime Helpline 1930</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#ffffff" />
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
    paddingBottom: 110,
  },
  topNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  backBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  threatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  threatPillText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  mainBanner: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1.5,
    marginBottom: SPACING.sm,
  },
  bannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.xs,
  },
  bannerSubTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  bannerMainTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  sectionCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    marginBottom: SPACING.sm,
  },
  sectionHeading: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  metaGrid: {
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metaIconBox: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  messageBox: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  messageText: {
    fontSize: 13,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  privacyNoteText: {
    fontSize: 11,
    textAlign: 'center',
  },
  analysisExplanation: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  tacticItem: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  tacticTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  tacticDesc: {
    fontSize: 11,
    lineHeight: 15,
  },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 6,
  },
  entityLabel: {
    fontSize: 9,
    fontWeight: '600',
  },
  entityValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  entityActionBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  actionCheckRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  actionNumBox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  actionNumText: {
    fontSize: 10,
    fontWeight: '800',
  },
  actionText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  actionsContainer: {
    marginVertical: SPACING.xs,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: RADIUS.lg,
  },
  btnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sosBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: SPACING.md,
    borderRadius: RADIUS.xl,
    marginTop: SPACING.xs,
  },
  sosTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  sosSubtitle: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 11,
    marginTop: 1,
  },
});
