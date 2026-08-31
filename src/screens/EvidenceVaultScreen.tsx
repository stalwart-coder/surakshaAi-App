import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fetchEvidenceVault, deleteEvidenceFromVault } from '../services/api/apiClient';
import { EvidenceItem } from '../types/security';
import { RiskBadgeNative } from '../components/native/RiskBadgeNative';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';

import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export const EvidenceVaultScreen: React.FC = () => {
  const { colors } = useTheme();
  const [evidenceList, setEvidenceList] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const items = await fetchEvidenceVault();
      setEvidenceList(items);
    } catch (e) {
      console.warn('Could not load evidence', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDelete = async (id: string) => {
    Alert.alert('Delete Evidence', 'Permanently purge this item from your encrypted vault?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteEvidenceFromVault(id);
          loadData();
        },
      },
    ]);
  };

  const handleExport = async () => {
    if (evidenceList.length === 0) {
      Alert.alert('No Evidence Stored', 'Save suspicious messages or threats to the Evidence Vault before exporting a dossier.');
      return;
    }

    setIsExporting(true);
    try {
      const reportHeader = `==========================================================\n` +
        `   SURAKSHA AI — CYBERCRIME FORENSIC EVIDENCE DOSSIER\n` +
        `   Generated on: ${new Date().toLocaleString('en-IN')}\n` +
        `   Portal: cybercrime.gov.in | Helpline: 1930\n` +
        `==========================================================\n\n` +
        `Total Items Captured: ${evidenceList.length}\n\n`;

      const itemsReport = evidenceList.map((item, index) => {
        return `----------------------------------------------------------\n` +
          `CASE EVIDENCE ITEM #${index + 1}\n` +
          `Case Ref ID: ${item.caseReferenceId}\n` +
          `Title: ${item.title}\n` +
          `Date Logged: ${item.dateAdded}\n` +
          `Risk Level: ${item.riskLevel}\n` +
          `Scam Category: ${item.scamCategory || 'General Scam'}\n` +
          `Source Type: ${item.type}\n` +
          `Content / Transcript: ${item.content || 'N/A'}\n` +
          `Tags: ${(item.tags || []).join(', ')}\n` +
          `Encrypted: ${item.isEncrypted ? 'YES (AES-256)' : 'NO'}\n` +
          `----------------------------------------------------------\n`;
      }).join('\n');

      const footer = `\n==========================================================\n` +
        `INSTRUCTIONS FOR SUBMISSION TO LAW ENFORCEMENT:\n` +
        `1. Visit https://cybercrime.gov.in or call 1930 immediately.\n` +
        `2. Submit this dossier along with transaction UTR/bank SMS.\n` +
        `3. Keep original digital recordings intact without edits.\n` +
        `==========================================================\n`;

      const fullDossier = reportHeader + itemsReport + footer;
      const fileUri = `${FileSystem.cacheDirectory}suraksha_evidence_dossier_${Date.now()}.txt`;

      await FileSystem.writeAsStringAsync(fileUri, fullDossier, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/plain',
          dialogTitle: 'Export Suraksha AI Cyber Evidence Dossier',
          UTI: 'public.plain-text',
        });
      } else {
        Alert.alert('Dossier Generated', `Evidence saved to: ${fileUri}`);
      }
    } catch (err: any) {
      Alert.alert('Export Failed', err.message || 'Could not export dossier file.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Evidence Vault</Text>
            <View style={[styles.encBadge, { backgroundColor: colors.surface }]}>
              <Text style={[TYPOGRAPHY.caption, { color: colors.accentPurple, fontWeight: '800' }]}>AES-256</Text>
            </View>
          </View>
          <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: 2 }]}>
            Tamper-evident locker for cyber extortion evidence
          </Text>
        </View>

        <TouchableOpacity
          onPress={handleExport}
          style={[styles.exportBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Ionicons name="download-outline" size={14} color={colors.primaryLight} style={{ marginRight: 4 }} />
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>Export</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="small" color={colors.primaryLight} style={{ marginTop: 40 }} />
      ) : (
        <View style={{ gap: SPACING.md, marginTop: SPACING.xs }}>
          {evidenceList.length > 0 ? (
            evidenceList.map((item) => (
              <View
                key={item.id}
                style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.caseRow}>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '800', fontFamily: 'monospace' }]}>
                        {item.caseReferenceId}
                      </Text>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>• {item.dateAdded}</Text>
                    </View>
                    <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text }]}>{item.title}</Text>
                  </View>
                  <RiskBadgeNative level={item.riskLevel} size="sm" />
                </View>

                {item.content && (
                  <View style={[styles.snippetBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                    <Text style={[TYPOGRAPHY.codeSnippet, { color: colors.text }]}>"{item.content}"</Text>
                  </View>
                )}

                {item.notes ? (
                  <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginBottom: SPACING.xs }]}>
                    <Text style={{ fontWeight: '800', color: colors.text }}>Notes: </Text>
                    {item.notes}
                  </Text>
                ) : null}

                <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                  <View style={styles.tagsRow}>
                    {item.tags?.map((tag, idx) => (
                      <View key={idx} style={[styles.tagPill, { backgroundColor: colors.surface }]}>
                        <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>#{tag}</Text>
                      </View>
                    ))}
                  </View>

                  <TouchableOpacity onPress={() => handleDelete(item.id)}>
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyBox}>
              <Ionicons name="bookmark-outline" size={42} color={colors.textMuted} />
              <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginTop: SPACING.sm }]}>
                Evidence Locker is Empty
              </Text>
              <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 2 }]}>
                Saved threat analyses and call logs will appear here.
              </Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  encBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  itemCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  caseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  snippetBox: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginVertical: SPACING.sm,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: SPACING.xs,
    borderTopWidth: 1,
  },
  tagsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  tagPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  emptyBox: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
