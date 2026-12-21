import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  fetchEvidenceVault,
  deleteEvidenceFromVault,
  saveEvidenceToVault,
} from '../services/api/apiClient';
import {
  getLocalEvidence,
  saveLocalEvidence,
  deleteLocalEvidence,
  StoredEvidenceItem,
} from '../services/storage/evidenceVault';
import { RiskBadgeNative } from '../components/native/RiskBadgeNative';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../store/authStore';
import { useSecurity } from '../store/securityStore';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { confirmAction, showAlert } from '../utils/alerts';

import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export const EvidenceVaultScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useSecurity();
  const [evidenceList, setEvidenceList] = useState<StoredEvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedItem, setSelectedItem] = useState<StoredEvidenceItem | null>(null);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Suspicious Scam');
  const [newContent, setNewContent] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const localItems = await getLocalEvidence();
      let remoteItems: StoredEvidenceItem[] = [];
      if (user && user.authMethod !== 'GUEST') {
        remoteItems = (await fetchEvidenceVault()) as StoredEvidenceItem[];
      }

      // Merge remote and local items without duplicates (dedupe by id or sha256Fingerprint)
      const seenFp = new Set<string>();
      const merged: StoredEvidenceItem[] = [];
      for (const item of [...remoteItems, ...localItems]) {
        const key = item.sha256Fingerprint || item.id;
        if (!seenFp.has(key)) {
          seenFp.add(key);
          merged.push(item);
        }
      }
      setEvidenceList(merged);
    } catch (e) {
      console.warn('Could not load evidence', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const handleDelete = (id: string) => {
    confirmAction(
      'Delete Evidence',
      'Permanently purge this item from your Evidence Vault?',
      async () => {
        if (user && user.authMethod !== 'GUEST') {
          await deleteEvidenceFromVault(id);
        }
        await deleteLocalEvidence(id);
        if (selectedItem?.id === id) setSelectedItem(null);
        await loadData();
      },
      'Delete',
      true
    );
  };

  const handleAddManual = async () => {
    if (!newTitle.trim() || !newContent.trim()) {
      showAlert('Missing Information', 'Please enter a title and suspicious message, URL, or note.');
      return;
    }
    const payload = {
      title: newTitle.trim(),
      scamCategory: newCategory.trim() || 'Suspicious Scam',
      type: 'TEXT' as const,
      content: newContent.trim(),
      riskLevel: 'HIGH' as const,
      notes: newNotes.trim(),
      tags: [newCategory.trim() || 'Manual Evidence'],
    };

    try {
      let savedRemote: any = null;
      if (user && user.authMethod !== 'GUEST') {
        savedRemote = await saveEvidenceToVault(payload);
      }
      const { isDuplicate } = await saveLocalEvidence({
        ...payload,
        id: savedRemote?.id,
        caseReferenceId: savedRemote?.caseReferenceId,
        dateAdded: savedRemote?.dateAdded,
        sha256Fingerprint: savedRemote?.sha256Fingerprint,
      });
      if (isDuplicate) {
        showAlert('Duplicate Evidence', 'An identical item (matching SHA-256 hash) is already saved in your vault.');
      }
      setNewTitle('');
      setNewContent('');
      setNewNotes('');
      setAddModalVisible(false);
      await loadData();
    } catch (e: any) {
      const { isDuplicate } = await saveLocalEvidence(payload);
      if (isDuplicate) {
        showAlert('Duplicate Evidence', 'An identical item is already saved locally.');
      }
      setNewTitle('');
      setNewContent('');
      setNewNotes('');
      setAddModalVisible(false);
      await loadData();
    }
  };

  const handleExport = async () => {
    if (evidenceList.length === 0) {
      showAlert('No Evidence Stored', 'Save suspicious messages or threats to the Evidence Vault before exporting a dossier.');
      return;
    }

    setIsExporting(true);
    try {
      const reportHeader =
        `==========================================================\n` +
        `   SURAKSHA AI — CYBERCRIME FORENSIC EVIDENCE DOSSIER\n` +
        `   Generated on: ${new Date().toLocaleString('en-IN')}\n` +
        `   Portal: cybercrime.gov.in | Helpline: 1930\n` +
        `==========================================================\n\n` +
        `Total Items Captured: ${evidenceList.length}\n\n`;

      const itemsReport = evidenceList
        .map((item, index) => {
          return (
            `----------------------------------------------------------\n` +
            `CASE EVIDENCE ITEM #${index + 1}\n` +
            `Case Ref ID: ${item.caseReferenceId}\n` +
            `Title: ${item.title}\n` +
            `Date Logged: ${item.dateAdded}\n` +
            `Risk Level: ${item.riskLevel}\n` +
            `Scam Category: ${item.scamCategory || 'General Scam'}\n` +
            `Source Type: ${item.type}\n` +
            `SHA-256 Fingerprint: ${item.sha256Fingerprint || 'N/A'}\n` +
            `Content / Transcript: ${item.content || 'N/A'}\n` +
            `Notes: ${item.notes || 'None'}\n` +
            `Tags: ${(item.tags || []).join(', ')}\n` +
            `----------------------------------------------------------\n`
          );
        })
        .join('\n');

      const footer =
        `\n==========================================================\n` +
        `INSTRUCTIONS FOR SUBMISSION TO LAW ENFORCEMENT:\n` +
        `1. Visit https://cybercrime.gov.in or call 1930 immediately.\n` +
        `2. Submit this dossier along with transaction UTR/bank SMS.\n` +
        `3. Keep original digital recordings intact without edits.\n` +
        `==========================================================\n`;

      const fullDossier = reportHeader + itemsReport + footer;

      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([fullDossier], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `suraksha_evidence_dossier_${Date.now()}.txt`;
        a.click();
        URL.revokeObjectURL(url);
        showAlert('Dossier Exported', 'Forensic evidence dossier downloaded.');
      } else {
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
          showAlert('Dossier Generated', `Evidence saved to: ${fileUri}`);
        }
      }
    } catch (err: any) {
      showAlert('Export Failed', err.message || 'Could not export dossier file.');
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
            <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>{t.vault}</Text>
            <View style={[styles.encBadge, { backgroundColor: colors.primarySoft }]}>
              <Text style={[TYPOGRAPHY.caption, { color: colors.primary }]}>SHA-256</Text>
            </View>
          </View>
          <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
            Secure locker for saved scam messages and reports
          </Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity
            onPress={() => setAddModalVisible(true)}
            style={[styles.exportBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
          >
            <Ionicons name="add" size={14} color="#ffffff" style={{ marginRight: 2 }} />
            <Text style={[TYPOGRAPHY.subTextMedium, { color: '#ffffff' }]}>Add</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleExport}
            disabled={isExporting}
            style={[styles.exportBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="download-outline" size={14} color={colors.primaryLight} style={{ marginRight: 4 }} />
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>Export</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="small" color={colors.primaryLight} style={{ marginTop: 40 }} />
      ) : (
        <View style={{ gap: SPACING.md, marginTop: SPACING.xs }}>
          {evidenceList.length > 0 ? (
            evidenceList.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => setSelectedItem(item)}
                activeOpacity={0.85}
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

                {item.content ? (
                  <View style={[styles.snippetBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                    <Text style={[TYPOGRAPHY.codeSnippet, { color: colors.text }]} numberOfLines={3}>
                      "{item.content}"
                    </Text>
                  </View>
                ) : null}

                {item.notes ? (
                  <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginBottom: SPACING.xs }]} numberOfLines={2}>
                    <Text style={{ fontWeight: '800', color: colors.text }}>Notes: </Text>
                    {item.notes}
                  </Text>
                ) : null}

                <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                  <View style={styles.tagsRow}>
                    {item.tags?.slice(0, 3).map((tag, idx) => (
                      <View key={idx} style={[styles.tagPill, { backgroundColor: colors.surface }]}>
                        <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>#{tag}</Text>
                      </View>
                    ))}
                  </View>

                  <TouchableOpacity onPress={() => handleDelete(item.id)}>
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyBox}>
              <Ionicons name="folder-outline" size={38} color={colors.textMuted} />
              <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginTop: SPACING.sm }]}>
                No saved evidence yet
              </Text>
              <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 4, textAlign: 'center' }]}>
                Save scan results or tap Add to keep a record with a SHA-256 fingerprint.
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Evidence Detail Modal */}
      <Modal visible={!!selectedItem} transparent animationType="fade">
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {selectedItem && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '800', fontFamily: 'monospace' }]}>
                    {selectedItem.caseReferenceId}
                  </Text>
                  <TouchableOpacity onPress={() => setSelectedItem(null)}>
                    <Ionicons name="close" size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginTop: 4 }]}>
                  {selectedItem.title}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 2 }]}>
                  {selectedItem.scamCategory} • {selectedItem.type} • {selectedItem.dateAdded}
                </Text>

                <View style={[styles.snippetBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border, marginTop: 12 }]}>
                  <Text style={[TYPOGRAPHY.codeSnippet, { color: colors.text }]}>{selectedItem.content}</Text>
                </View>

                {selectedItem.notes ? (
                  <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 8 }]}>
                    <Text style={{ fontWeight: '800', color: colors.text }}>Notes: </Text>
                    {selectedItem.notes}
                  </Text>
                ) : null}

                {selectedItem.sha256Fingerprint ? (
                  <View style={{ marginTop: 10 }}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, fontWeight: '800' }]}>
                      SHA-256 INTEGRITY FINGERPRINT
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, fontFamily: 'monospace', marginTop: 2 }]}>
                      {selectedItem.sha256Fingerprint}
                    </Text>
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                  <TouchableOpacity
                    onPress={() => handleDelete(selectedItem.id)}
                    style={[styles.modalBtn, { borderColor: colors.dangerBorder, borderWidth: 1, flex: 1 }]}
                  >
                    <Text style={[TYPOGRAPHY.buttonSecondary, { color: colors.danger }]}>Delete</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setSelectedItem(null)}
                    style={[styles.modalBtn, { backgroundColor: colors.primary, flex: 1 }]}
                  >
                    <Text style={[TYPOGRAPHY.buttonPrimary, { color: '#ffffff' }]}>Close</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Add Manual Evidence Modal */}
      <Modal visible={addModalVisible} transparent animationType="fade">
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>Add Evidence Record</Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 2, marginBottom: 10 }]}>
              Stored with SHA-256 integrity fingerprint
            </Text>

            <TextInput
              value={newTitle}
              onChangeText={setNewTitle}
              placeholder="Title (e.g. Fake Bank SMS)"
              placeholderTextColor={colors.inputPlaceholder}
              style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText }]}
            />
            <TextInput
              value={newCategory}
              onChangeText={setNewCategory}
              placeholder="Category (e.g. Bank KYC Scam)"
              placeholderTextColor={colors.inputPlaceholder}
              style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText, marginTop: 8 }]}
            />
            <TextInput
              value={newContent}
              onChangeText={setNewContent}
              placeholder="Paste suspicious message, URL, phone or UPI ID..."
              placeholderTextColor={colors.inputPlaceholder}
              multiline
              style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText, height: 80, marginTop: 8, textAlignVertical: 'top' }]}
            />
            <TextInput
              value={newNotes}
              onChangeText={setNewNotes}
              placeholder="Optional notes (sender number, time, etc.)"
              placeholderTextColor={colors.inputPlaceholder}
              style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText, marginTop: 8 }]}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity
                onPress={() => setAddModalVisible(false)}
                style={[styles.modalBtn, { borderColor: colors.border, borderWidth: 1, flex: 1 }]}
              >
                <Text style={[TYPOGRAPHY.buttonSecondary, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleAddManual}
                style={[styles.modalBtn, { backgroundColor: colors.primary, flex: 1 }]}
              >
                <Text style={[TYPOGRAPHY.buttonPrimary, { color: '#ffffff' }]}>Save Evidence</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    marginBottom: SPACING.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  encBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  itemCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.xs,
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
    marginVertical: SPACING.xs,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: SPACING.sm,
    marginTop: 4,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    flex: 1,
  },
  tagPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 50,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    maxHeight: '85%',
  },
  modalInput: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    fontSize: 13,
  },
  modalBtn: {
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
});
