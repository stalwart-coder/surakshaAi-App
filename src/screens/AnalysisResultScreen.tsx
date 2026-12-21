import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnalysisResult } from '../types/security';
import { ManipulationRadarNative } from '../components/native/ManipulationRadarNative';
import { VerificationChecklistNative } from '../components/native/VerificationChecklistNative';
import { saveEvidenceToVault } from '../services/api/apiClient';
import { saveLocalEvidence } from '../services/storage/evidenceVault';
import { useTheme } from '../theme/ThemeContext';
import { useSecurity } from '../store/securityStore';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { showAlert } from '../utils/alerts';
import { PrimaryButton, SecondaryButton, ScanResultCard, SectionHeader } from '../components/ui';

interface AnalysisResultScreenProps {
  result: AnalysisResult;
  onBack: () => void;
  onOpenSOS?: () => void;
  onAskAssistant?: (result: AnalysisResult) => void;
}

export const AnalysisResultScreen: React.FC<AnalysisResultScreenProps> = ({
  result,
  onBack,
  onOpenSOS,
  onAskAssistant,
}) => {
  const { colors } = useTheme();
  const { t } = useSecurity();
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const isHighOrCritical = result.riskLevel === 'CRITICAL' || result.riskLevel === 'HIGH';

  const handleSaveToVault = async () => {
    setSaving(true);
    const payload = {
      title: `${result.scamCategory} Check`,
      scamCategory: result.scamCategory,
      type: result.type,
      content: result.inputContent,
      riskLevel: result.riskLevel,
      notes: `Risk score ${result.riskScore}% with ${result.manipulationTactics?.length || 0} manipulation indicators.`,
      tags: [result.scamCategory, ...(result.detectedLanguages || []).map((l) => l.name)],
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
      setIsSaved(true);
      showAlert('Saved', 'Added to your Evidence Vault.');
    } catch {
      const { isDuplicate } = await saveLocalEvidence(payload);
      setIsSaved(true);
      showAlert(
        isDuplicate ? 'Already saved' : 'Saved locally',
        isDuplicate
          ? 'A matching record is already in your Evidence Vault.'
          : 'Saved on this device. Connect to the server to sync.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleShareWarning = async () => {
    const shareText = `Suraksha AI Scan Result
Risk Level: ${result.riskLevel} (${result.riskScore}%)
Category: ${result.scamCategory}
Recommendation: ${result.immediateAction || 'Verify through an official source before responding or making a payment.'}`;

    try {
      await Share.share({
        title: 'Suraksha AI Scan Result',
        message: shareText,
      });
    } catch { }
  };

  const recommendedActions =
    result.stepByStepPlaybook && result.stepByStepPlaybook.length > 0
      ? result.stepByStepPlaybook
      : isHighOrCritical
        ? [
          'Do not click links or download files from this message.',
          'Never share your OTP, UPI PIN, card CVV, or banking passwords.',
          'Verify independently using the official app, website, or helpline.',
          'Report suspected cyber fraud on 1930 or cybercrime.gov.in.',
        ]
        : [
          'Still check sender details carefully before clicking unfamiliar links.',
          'Never share OTPs or PINs with anyone.',
        ];

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Meta Summary */}
      <View style={styles.metaRow}>
        <View style={[styles.chip, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
          <Ionicons name="shield-outline" size={14} color={colors.primary} />
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>{t.scan}</Text>
        </View>
        {result.detectedLanguages && result.detectedLanguages.length > 0 && (
          <View style={[styles.chip, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
            <Ionicons name="language-outline" size={14} color={colors.primary} />
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              {result.detectedLanguages.map((l) => l.name).join(' / ')}
            </Text>
          </View>
        )}
      </View>

      {/* Primary Assessment Card */}
      <ScanResultCard result={result} />

      {/* Separate Risk Score vs Confidence Metrics */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={{ flexDirection: 'row', gap: SPACING.sm }}>
          <View style={[styles.metricTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Risk score</Text>
            <Text style={[TYPOGRAPHY.statNumber, { color: isHighOrCritical ? colors.danger : colors.text }]}>
              {result.riskScore}%
            </Text>
          </View>
          <View style={[styles.metricTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Confidence</Text>
            <Text style={[TYPOGRAPHY.statNumber, { color: colors.primary }]}>
              {typeof result.confidence === 'number'
                ? `${Math.round(result.confidence)}%`
                : typeof result.ocrConfidence === 'number'
                  ? `${Math.round(result.ocrConfidence)}%`
                  : typeof result.mlProbability === 'number'
                    ? `${Math.round(result.mlProbability * 100)}%`
                    : '—'}
            </Text>
          </View>
        </View>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 6 }]}>
          Risk score measures threat severity; confidence reflects how strongly the available signal supports this assessment.
        </Text>
      </View>

      {/* QR Decoded Details (never auto-opens or initiates payment) */}
      {result.qrDecoded && (
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: 6 }]}>
            Decoded QR payload ({result.qrDecoded.payloadType})
          </Text>
          {result.qrDecoded.upiDetails?.pa && (
            <Text style={[TYPOGRAPHY.subText, { color: colors.text, marginBottom: 2 }]}>
              Payee UPI: {result.qrDecoded.upiDetails.pa}
            </Text>
          )}
          {result.qrDecoded.upiDetails?.pn && (
            <Text style={[TYPOGRAPHY.subText, { color: colors.text, marginBottom: 2 }]}>
              Name: {result.qrDecoded.upiDetails.pn}
            </Text>
          )}
          {result.qrDecoded.upiDetails?.am && (
            <Text style={[TYPOGRAPHY.subText, { color: colors.warning, marginBottom: 4 }]}>
              Amount requested: ₹{result.qrDecoded.upiDetails.am}
            </Text>
          )}
          <View style={[styles.quoteBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.text }]} numberOfLines={4}>
              {result.qrDecoded.rawData}
            </Text>
          </View>
        </View>
      )}

      {/* URL Redirect & Threat-Intel Details */}
      {result.urlAnalysis && (
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: 6 }]}>
            Domain &amp; threat intelligence
          </Text>
          <Text style={[TYPOGRAPHY.subText, { color: colors.text }]}>
            Domain: {result.urlAnalysis.domain}
          </Text>
          {result.urlAnalysis.redirectChain && result.urlAnalysis.redirectChain.length > 1 && (
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 4 }]}>
              Redirects ({result.urlAnalysis.redirectChain.length - 1}): {result.urlAnalysis.redirectChain.join(' → ')}
            </Text>
          )}
          {result.urlAnalysis.threatIntel && (
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 4 }]}>
              Threat intel: {result.urlAnalysis.threatIntel.checked
                ? `${result.urlAnalysis.threatIntel.provider || 'External'} (${result.urlAnalysis.threatIntel.verdict})`
                : `Unavailable (${result.urlAnalysis.threatIntel.verdict || 'heuristic only'})`}
            </Text>
          )}
        </View>
      )}

      {/* Extracted Indicators (URLs, Phones, UPI IDs, Payment Instructions) */}
      {result.extractedEntities &&
        ((result.extractedEntities.urls?.length || 0) > 0 ||
          (result.extractedEntities.phoneNumbers?.length || 0) > 0 ||
          (result.extractedEntities.upiIds?.length || 0) > 0 ||
          (result.extractedEntities.paymentInstructions?.length || 0) > 0) && (
          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: 6 }]}>
              Extracted information
            </Text>
            {result.extractedEntities.urls?.map((u, i) => (
              <Text key={`url-${i}`} style={[TYPOGRAPHY.caption, { color: colors.primary, marginBottom: 3 }]}>
                URL: {u}
              </Text>
            ))}
            {result.extractedEntities.phoneNumbers?.map((p, i) => (
              <Text key={`ph-${i}`} style={[TYPOGRAPHY.caption, { color: colors.text, marginBottom: 3 }]}>
                Phone: {p}
              </Text>
            ))}
            {result.extractedEntities.upiIds?.map((u, i) => (
              <Text key={`upi-${i}`} style={[TYPOGRAPHY.caption, { color: colors.text, marginBottom: 3 }]}>
                UPI ID: {u}
              </Text>
            ))}
            {result.extractedEntities.paymentInstructions?.map((pi, i) => (
              <Text key={`pay-${i}`} style={[TYPOGRAPHY.caption, { color: colors.warning, marginBottom: 3 }]}>
                Payment phrase: {pi}
              </Text>
            ))}
          </View>
        )}

      {/* Limitations Notice */}
      {result.limitations && result.limitations.length > 0 && (
        <View style={[styles.noticeCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
          <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.label, { color: colors.text }]}>Assessment limitations</Text>
            {result.limitations.map((lim, i) => (
              <Text key={`lim-${i}`} style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                • {lim}
              </Text>
            ))}
          </View>
        </View>
      )}

      {/* Impersonation Note if detected */}
      {result.impersonatedEntity && (
        <View style={[styles.noticeCard, { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder }]}>
          <Ionicons name="alert-circle-outline" size={18} color={colors.warning} />
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>
              Possible impersonation: {result.impersonatedEntity}
            </Text>
            {result.officialSourceWarning && (
              <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
                {result.officialSourceWarning}
              </Text>
            )}
          </View>
        </View>
      )}

      {/* Checked Input Preview */}
      {!!result.inputContent && (
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: 6 }]}>
            Analysed content
          </Text>
          <View style={[styles.quoteBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.subText, { color: colors.text }]} numberOfLines={6}>
              {result.inputContent}
            </Text>
          </View>
        </View>
      )}

      {/* Psychological Manipulation Indicators */}
      {result.manipulationTactics && result.manipulationTactics.length > 0 && (
        <View style={{ marginTop: SPACING.xs }}>
          <ManipulationRadarNative tactics={result.manipulationTactics} />
        </View>
      )}

      {/* Recommended Actions */}
      <View style={{ marginTop: SPACING.xs }}>
        <VerificationChecklistNative
          steps={recommendedActions}
          title="Recommended next actions"
        />
      </View>

      {/* Disclaimer & Actions */}
      <SectionHeader title="Actions" />
      <View style={styles.actionsStack}>
        <View style={styles.actionsRow}>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label={isSaved ? t.safe : saving ? t.loading : t.saveEvidence}
              icon={isSaved ? 'bookmark' : 'bookmark-outline'}
              onPress={handleSaveToVault}
              disabled={saving || isSaved}
            />
          </View>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label="Share result"
              icon="share-outline"
              onPress={handleShareWarning}
            />
          </View>
        </View>

        {onAskAssistant && (
          <SecondaryButton
            label={t.assistant}
            icon="chatbubbles-outline"
            onPress={() => onAskAssistant(result)}
          />
        )}

        {isHighOrCritical && onOpenSOS && (
          <PrimaryButton
            label={t.callHelpline}
            icon="call-outline"
            variant="danger"
            onPress={onOpenSOS}
          />
        )}

        <PrimaryButton
          label="Scan another item"
          icon="scan-outline"
          onPress={onBack}
        />
      </View>

      <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, textAlign: 'center', marginTop: SPACING.md }]}>
        Suraksha AI provides automated risk guidance. Always verify urgent requests with the official organization directly.
      </Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: 110,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  metricTile: {
    flex: 1,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
    marginTop: SPACING.sm,
  },
  sectionCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
    marginTop: SPACING.sm,
  },
  quoteBox: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.sm,
  },
  actionsStack: {
    gap: SPACING.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
});
