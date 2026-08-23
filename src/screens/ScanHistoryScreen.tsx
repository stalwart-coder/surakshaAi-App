import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fetchScanHistory, deleteScanRecord } from '../services/api/apiClient';
import { RiskBadgeNative } from '../components/native/RiskBadgeNative';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { AnalysisResult } from '../types/security';

interface ScanHistoryScreenProps {
  onSelectScan: (result: AnalysisResult) => void;
  onBack: () => void;
}

export const ScanHistoryScreen: React.FC<ScanHistoryScreenProps> = ({ onSelectScan, onBack }) => {
  const { colors } = useTheme();
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const loadHistory = async () => {
    setLoading(true);
    try {
      const records = await fetchScanHistory(
        filterType === 'ALL' ? undefined : filterType,
        searchQuery || undefined
      );
      setScans(records);
    } catch (e) {
      console.warn('Could not load history', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [filterType, searchQuery]);

  const handleDelete = async (scanId: string) => {
    Alert.alert('Delete Scan', 'Remove this scan record from database history?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteScanRecord(scanId);
          loadHistory();
        },
      },
    ]);
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topNav}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={18} color={colors.textSecondary} />
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.textSecondary, marginLeft: 4 }]}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.header}>
        <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Real Scan History</Text>
        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: 2 }]}>
          Verified records retrieved from secure backend database
        </Text>
      </View>

      {/* Search Input */}
      <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search" size={16} color={colors.textMuted} style={{ marginRight: 6 }} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search scans by keyword, category, or filename..."
          placeholderTextColor={colors.inputPlaceholder}
          style={[styles.searchInput, { color: colors.inputText }]}
        />
      </View>

      {/* Filter Chips */}
      <View style={styles.chipsRow}>
        {['ALL', 'TEXT', 'LINK', 'SCREENSHOT', 'AUDIO'].map((t) => {
          const isActive = filterType === t;
          return (
            <TouchableOpacity
              key={t}
              onPress={() => setFilterType(t)}
              style={[
                styles.chip,
                {
                  backgroundColor: isActive ? colors.primary : colors.card,
                  borderColor: isActive ? colors.primaryLight : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: isActive ? '#ffffff' : colors.textSecondary, fontWeight: isActive ? '800' : '500' },
                ]}
              >
                {t}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Scans List */}
      {loading ? (
        <ActivityIndicator size="small" color={colors.primaryLight} style={{ marginTop: 40 }} />
      ) : scans.length > 0 ? (
        <View style={{ gap: SPACING.sm, marginTop: SPACING.xs }}>
          {scans.map((item) => {
            const risk = item.analysis?.riskLevel || 'LOW';
            return (
              <View
                key={item.id}
                style={[styles.scanCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={styles.scanTop}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.typeRow}>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '800' }]}>
                        {item.type}
                      </Text>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                        • {new Date(item.createdAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text, marginTop: 2 }]} numberOfLines={1}>
                      {item.analysis?.scamCategory || item.originalFileName || 'Direct Scan'}
                    </Text>
                  </View>
                  <RiskBadgeNative level={risk} size="sm" />
                </View>

                {item.analysis?.explanation && (
                  <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginVertical: SPACING.xs }]} numberOfLines={2}>
                    {item.analysis.explanation}
                  </Text>
                )}

                <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                    Status: {item.status}
                  </Text>
                  <View style={styles.actionBtns}>
                    <TouchableOpacity onPress={() => handleDelete(item.id)}>
                      <Ionicons name="trash-outline" size={16} color={colors.danger} />
                    </TouchableOpacity>
                    {item.analysis && (
                      <TouchableOpacity
                        onPress={() => onSelectScan(item.analysis)}
                        style={[styles.viewBtn, { backgroundColor: colors.primaryMuted }]}
                      >
                        <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '800' }]}>
                          View Report
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyBox}>
          <Ionicons name="documents-outline" size={38} color={colors.textMuted} />
          <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginTop: SPACING.sm }]}>No Scans Found</Text>
          <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 2 }]}>
            Scans saved with history permission will appear here.
          </Text>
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
  topNav: {
    marginBottom: SPACING.xs,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  header: {
    marginBottom: SPACING.xs,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderWidth: 1,
    marginVertical: SPACING.xs,
  },
  searchInput: {
    fontSize: 13,
    flex: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginVertical: SPACING.xs,
  },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  scanCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
  },
  scanTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: SPACING.xs,
    borderTopWidth: 1,
    marginTop: 4,
  },
  actionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  viewBtn: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  emptyBox: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
