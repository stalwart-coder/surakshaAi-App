import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';
import { fetchScanHistory, deleteScanRecord } from '../services/api/apiClient';
import { AnalysisResult } from '../types/security';
import { RiskBadgeNative } from '../components/native/RiskBadgeNative';
import { EmptyState } from '../components/ui';
import { confirmAction, showAlert } from '../utils/alerts';

interface ScanHistoryScreenProps {
  onSelectScan: (result: AnalysisResult) => void;
  onBack: () => void;
}

export const ScanHistoryScreen: React.FC<ScanHistoryScreenProps> = ({ onSelectScan }) => {
  const { colors } = useTheme();
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterRisk, setFilterRisk] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchScans = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchScanHistory(
        filterType === 'ALL' ? undefined : filterType,
        searchQuery || undefined,
        filterRisk === 'ALL' ? undefined : filterRisk
      );
      setScans(res || []);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Unable to load scan history.');
      setScans([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScans();
  }, [filterType, filterRisk]);

  const handleDelete = (id: string) => {
    confirmAction('Delete scan record', 'Remove this item from your scan history?', async () => {
      try {
        await deleteScanRecord(id);
        setScans((prev) => prev.filter((s) => s.id !== id));
      } catch {
        showAlert('Error', 'Could not delete scan record.');
      }
    });
  };

  const types = [
    { id: 'ALL', label: 'All' },
    { id: 'TEXT', label: 'Messages' },
    { id: 'LINK', label: 'Links' },
    { id: 'SCREENSHOT', label: 'Screenshots' },
    { id: 'CALL_GUARD', label: 'Audio' },
    { id: 'QR', label: 'QR' },
  ];

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Scan History</Text>
        <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
          Review your saved security checks.
        </Text>
      </View>

      <View style={[styles.searchBar, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
        <Ionicons name="search-outline" size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={fetchScans}
          placeholder="Search scan history..."
          placeholderTextColor={colors.inputPlaceholder}
          style={[styles.searchInput, { color: colors.inputText }]}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {types.map((item) => {
          const isActive = filterType === item.id;
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => setFilterType(item.id)}
              style={[
                styles.chip,
                {
                  backgroundColor: isActive ? colors.primary : colors.card,
                  borderColor: isActive ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.subTextMedium,
                  { color: isActive ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {[
          { id: 'ALL', label: 'Any Risk' },
          { id: 'CRITICAL', label: 'Critical' },
          { id: 'HIGH', label: 'High' },
          { id: 'MEDIUM', label: 'Medium' },
          { id: 'LOW', label: 'Low' },
          { id: 'SAFE', label: 'Safe' },
        ].map((item) => {
          const isActive = filterRisk === item.id;
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => setFilterRisk(item.id)}
              style={[
                styles.chip,
                {
                  backgroundColor: isActive ? colors.primaryAccent : colors.surface,
                  borderColor: isActive ? colors.primaryAccent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: isActive ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {errorMsg && (
        <View style={{ padding: SPACING.md, alignItems: 'center' }}>
          <Text style={[TYPOGRAPHY.subText, { color: colors.danger, marginBottom: 8 }]}>{errorMsg}</Text>
          <TouchableOpacity
            onPress={fetchScans}
            style={[styles.chip, { backgroundColor: colors.primary, borderColor: colors.primary }]}
          >
            <Text style={[TYPOGRAPHY.subTextMedium, { color: '#FFFFFF' }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 40 }} />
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
                      <Text style={[TYPOGRAPHY.caption, { color: colors.primary }]}>{item.type}</Text>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                        · {new Date(item.createdAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginTop: 2 }]} numberOfLines={1}>
                      {item.analysis?.scamCategory || item.originalFileName || 'Message check'}
                    </Text>
                  </View>
                  <RiskBadgeNative level={risk} compact />
                </View>

                {item.analysis?.explanation && (
                  <Text
                    style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginVertical: SPACING.xs }]}
                    numberOfLines={2}
                  >
                    {item.analysis.explanation}
                  </Text>
                )}

                <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                    {item.status || 'Completed'}
                  </Text>
                  <View style={styles.actionBtns}>
                    <TouchableOpacity onPress={() => handleDelete(item.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Ionicons name="trash-outline" size={16} color={colors.danger} />
                    </TouchableOpacity>
                    {item.analysis && (
                      <TouchableOpacity
                        onPress={() => onSelectScan(item.analysis)}
                        style={[styles.viewBtn, { backgroundColor: colors.primarySoft }]}
                      >
                        <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>View result</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={{ marginTop: SPACING.md }}>
          <EmptyState
            icon="documents-outline"
            title="No scan history yet"
            description="Saved checks from messages, links, images, and audio will appear here."
          />
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: 100,
  },
  header: {
    marginBottom: SPACING.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    height: TOUCH_TARGET.inputHeight,
    marginBottom: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginBottom: SPACING.md,
  },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  scanCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
  },
  scanTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
  },
  actionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  viewBtn: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
  },
});
