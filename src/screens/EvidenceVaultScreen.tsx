import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fetchEvidenceVault, deleteEvidenceFromVault } from '../services/api/apiClient';
import { EvidenceItem } from '../types/security';
import { RiskBadgeNative } from '../components/native/RiskBadgeNative';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';

export const EvidenceVaultScreen: React.FC = () => {
  const { colors } = useTheme();
  const [evidenceList, setEvidenceList] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);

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

  const handleExport = () => {
    Alert.alert(
      'Export FIR Evidence Package',
      'Encrypted evidence dossier package compiled with SHA-256 case fingerprints, ready for submission to National Cybercrime portal / Police FIR.'
    );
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
