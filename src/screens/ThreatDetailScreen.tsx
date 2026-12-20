import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Share,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SecurityAlert } from '../types/security';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { saveEvidenceToVault } from '../services/api/apiClient';
import { saveLocalEvidence } from '../services/storage/evidenceVault';
import { RiskBadgeNative } from '../components/native/RiskBadgeNative';
import { RiskMeterNative } from '../components/native/RiskMeterNative';
import { PrimaryButton, SecondaryButton } from '../components/ui';
import { showAlert, confirmAction } from '../utils/alerts';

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
  const { markAlertSaved, markAlertReported, dismissAlert } = useSecurity();
  const { colors } = useTheme();

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(alert.evidenceSaved);
  const [reported, setReported] = useState(alert.isReported);
  const [userNote, setUserNote] = useState('');

  const analysis = alert.analysisResult;
  const riskScore =
    analysis?.riskScore ??
    (alert.riskLevel === 'CRITICAL' ? 92 : alert.riskLevel === 'HIGH' ? 78 : 55);
  const isCriticalOrHigh = alert.riskLevel === 'CRITICAL' || alert.riskLevel === 'HIGH';

  const messageContent =
    analysis?.inputContent || (alert as any).inputContent || (alert as any).text || '';

  const urlMatch = messageContent.match(/(https?:\/\/[^\s]+)|(bit\.ly\/[^\s]+)|(tinyurl\.com\/[^\s]+)/i);
  const phoneMatch = messageContent.match(/(\+?\d[\d\s\-]{8,15})/);
  const upiMatch = messageContent.match(/([a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64})/);

  const detectedUrl = urlMatch?.[0];
  const detectedPhone = phoneMatch?.[0]?.trim();
  const detectedUpi = upiMatch?.[0];

  const handleSaveEvidence = async () => {
    setSaving(true);
    const payload = {
      title: `${alert.category || 'Alert'} — ${alert.title.split('—')[0]?.trim() || 'Message'}`,
      scamCategory: alert.category || 'Scam',
      type: (alert.sourceType === 'CALL_GUARD' ? 'AUDIO' : 'TEXT') as any,
      content: messageContent || alert.summary,
      riskLevel: alert.riskLevel as any,
      notes:
        userNote ||
        `Flagged at ${alert.timestamp} (${riskScore}% risk). Source: ${alert.title}`,
      tags: ['AutoAlert', alert.category || 'Scam', alert.riskLevel],
    };

    try {
      const savedBackend = await saveEvidenceToVault(payload);
      await saveLocalEvidence({
        ...payload,
        id: savedBackend?.id,
        caseReferenceId: savedBackend?.caseReferenceId,
        dateAdded: savedBackend?.dateAdded,
        sha256Fingerprint: (savedBackend as any)?.sha256Fingerprint,
      });
      markAlertSaved(alert.id);
      setSaved(true);
      showAlert('Saved to Vault', 'Added to your Evidence Vault.');
    } catch {
      const { isDuplicate } = await saveLocalEvidence(payload);
      markAlertSaved(alert.id);
      setSaved(true);
      showAlert(
        isDuplicate ? 'Already saved' : 'Saved locally',
        isDuplicate
          ? 'A matching record is already in your Evidence Vault.'
          : 'Saved on this device.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExportReport = async () => {
    const reportText = `Suraksha AI Threat Summary
Reference: ${alert.id}
Source: ${alert.title.split('—')[0]?.trim() || 'Messaging'}
Sender: ${alert.sourceName || 'Unknown'}
Time: ${alert.timestamp}
Risk Level: ${alert.riskLevel} (${riskScore}%)
Category: ${alert.category}

Reason: ${analysis?.explanation || alert.summary}

Recommended steps:
1. Do not click unfamiliar links or open attachments.
2. Never share OTPs, PINs, or payment credentials.
3. Call 1930 or visit cybercrime.gov.in to report cyber fraud.`;

    try {
      await Share.share({
        title: 'Suraksha AI Threat Summary',
        message: reportText,
      });
    } catch {}
  };

  const handleReportScam = () => {
    confirmAction(
      'Open Cybercrime Helpline 1930?',
      'You can report cyber fraud by calling 1930 or filing a report at cybercrime.gov.in.',
      () => {
        Linking.openURL('tel:1930').catch(() => {
          Linking.openURL('https://cybercrime.gov.in').catch(() => {});
        });
        markAlertReported(alert.id);
        setReported(true);
      },
      'Call 1930'
    );
  };

  const handleDeleteAlert = () => {
    Alert.alert('Delete alert', 'Remove this alert from your activity list?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          dismissAlert(alert.id);
          onBack();
        },
      },
    ]);
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Risk Summary Card */}
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: colors.card,
            borderColor: isCriticalOrHigh ? colors.dangerBorder : colors.warningBorder,
          },
        ]}
      >
        <View style={styles.bannerHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              {isCriticalOrHigh ? 'High-risk alert' : 'Suspicious alert'}
            </Text>
            <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.text, marginTop: 2 }]}>
              {alert.category || 'Suspicious message'}
            </Text>
          </View>
          <RiskBadgeNative level={alert.riskLevel} compact />
        </View>

        <RiskMeterNative score={riskScore} level={alert.riskLevel} />
      </View>

      {/* Source Metadata */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: SPACING.sm }]}>
          Source details
        </Text>
        <View style={styles.metaList}>
          <View style={styles.metaRow}>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted }]}>Source</Text>
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>
              {alert.title.split('—')[0]?.trim() || 'Messaging'}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted }]}>Sender</Text>
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>
              {alert.sourceName || detectedPhone || 'Notification'}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted }]}>Time</Text>
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>{alert.timestamp}</Text>
          </View>
        </View>
      </View>

      {/* Message Content */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: SPACING.xs }]}>
          Message text
        </Text>
        {messageContent ? (
          <View style={[styles.messageBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.subText, { color: colors.text }]}>{messageContent}</Text>
          </View>
        ) : (
          <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted }]}>
            Message preview is hidden based on your privacy settings.
          </Text>
        )}
      </View>

      {/* Explanation */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: SPACING.xs }]}>
          Why this was flagged
        </Text>
        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.text }]}>
          {analysis?.explanation || alert.summary}
        </Text>

        {analysis?.manipulationTactics && analysis.manipulationTactics.length > 0 && (
          <View style={{ marginTop: SPACING.sm, gap: 6 }}>
            {analysis.manipulationTactics.map((tactic, idx) => (
              <View key={idx} style={styles.tacticItem}>
                <Ionicons name="alert-circle-outline" size={16} color={colors.danger} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.dangerText }]}>
                    {tactic.name}
                  </Text>
                  <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary }]}>
                    {tactic.description}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Extracted Details */}
      {(detectedUrl || detectedPhone || detectedUpi) && (
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: SPACING.sm }]}>
            Detected details
          </Text>
          {detectedUrl && (
            <View style={[styles.entityRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="link-outline" size={16} color={colors.primary} />
              <Text style={[TYPOGRAPHY.subText, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                {detectedUrl}
              </Text>
              {onCheckUrl && (
                <TouchableOpacity onPress={() => onCheckUrl(detectedUrl)}>
                  <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>Check</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          {detectedPhone && (
            <View style={[styles.entityRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="call-outline" size={16} color={colors.primary} />
              <Text style={[TYPOGRAPHY.subText, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                {detectedPhone}
              </Text>
              {onCheckPhone && (
                <TouchableOpacity onPress={() => onCheckPhone(detectedPhone)}>
                  <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>Look up</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          {detectedUpi && (
            <View style={[styles.entityRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="wallet-outline" size={16} color={colors.primary} />
              <Text style={[TYPOGRAPHY.subText, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                {detectedUpi}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Optional Case Note */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: 6 }]}>
          Personal note (optional)
        </Text>
        <TextInput
          value={userNote}
          onChangeText={setUserNote}
          placeholder="Add notes before saving to Evidence Vault..."
          placeholderTextColor={colors.inputPlaceholder}
          style={[
            styles.noteInput,
            { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText },
          ]}
        />
      </View>

      {/* Actions */}
      <View style={styles.actionsStack}>
        <View style={styles.actionsRow}>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label={saved ? 'Saved' : saving ? 'Saving...' : 'Save to Vault'}
              icon={saved ? 'bookmark' : 'bookmark-outline'}
              onPress={handleSaveEvidence}
              disabled={saving || saved}
            />
          </View>
          <View style={{ flex: 1 }}>
            <SecondaryButton label="Share summary" icon="share-outline" onPress={handleExportReport} />
          </View>
        </View>

        <View style={styles.actionsRow}>
          <View style={{ flex: 1 }}>
            <PrimaryButton
              label={reported ? 'Reported (1930)' : 'Report Fraud (1930)'}
              variant="danger"
              icon="call-outline"
              onPress={handleReportScam}
            />
          </View>
          {onOpenSOS && (
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Emergency guide" icon="help-circle-outline" onPress={onOpenSOS} />
            </View>
          )}
        </View>

        <TouchableOpacity onPress={handleDeleteAlert} style={styles.deleteBtn}>
          <Ionicons name="trash-outline" size={16} color={colors.danger} />
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.danger }]}>Delete alert</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: 100,
    gap: SPACING.sm,
  },
  sectionCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
  },
  bannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  metaList: {
    gap: SPACING.xs,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  messageBox: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.sm,
  },
  tacticItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.xs,
  },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: SPACING.xs,
  },
  noteInput: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: 14,
  },
  actionsStack: {
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: SPACING.sm,
  },
});
