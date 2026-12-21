import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SecurityAlert } from '../types/security';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SHADOWS, SPACING } from '../theme/tokens';
import { ThreatCardNative } from '../components/native/ThreatCardNative';
import { EmptyState } from '../components/ui';

interface AlertsScreenProps {
  onViewDetails: (alert: SecurityAlert) => void;
  onOpenIntelligence?: () => void;
  onOpenHistory?: () => void;
}

export const AlertsScreen: React.FC<AlertsScreenProps> = ({
  onViewDetails,
  onOpenIntelligence,
  onOpenHistory,
}) => {
  const insets = useSafeAreaInsets();
  const { alerts, dailyStats, t } = useSecurity();
  const { colors, isDark } = useTheme();
  const [filterRisk, setFilterRisk] = useState<string>('ALL');
  const [query, setQuery] = useState<string>('');

  const counts = useMemo(() => {
    const out = { ALL: alerts.length, CRITICAL: 0, HIGH: 0, SUSPICIOUS: 0 };
    for (const a of alerts) {
      if (a.riskLevel === 'CRITICAL') out.CRITICAL += 1;
      else if (a.riskLevel === 'HIGH') out.HIGH += 1;
      else if (a.riskLevel === 'SUSPICIOUS') out.SUSPICIOUS += 1;
    }
    return out;
  }, [alerts]);

  const filters = [
    { id: 'ALL', label: t.activity, count: counts.ALL },
    { id: 'CRITICAL', label: t.critical, count: counts.CRITICAL },
    { id: 'HIGH', label: t.highRisk, count: counts.HIGH },
    { id: 'SUSPICIOUS', label: t.suspicious, count: counts.SUSPICIOUS },
  ];

  const filteredAlerts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return alerts.filter((a) => {
      if (filterRisk !== 'ALL' && a.riskLevel !== filterRisk) return false;
      if (!q) return true;
      return (
        (a.title || '').toLowerCase().includes(q) ||
        (a.category || '').toLowerCase().includes(q) ||
        (a.summary || '').toLowerCase().includes(q)
      );
    });
  }, [alerts, filterRisk, query]);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingBottom: Math.max(insets.bottom, 16) + 92,
        },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>{t.activity}</Text>
          <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
            {t.alerts} &amp; scan timeline
          </Text>
        </View>
        <View style={styles.headerActions}>
          {onOpenHistory && (
            <TouchableOpacity
              onPress={onOpenHistory}
              activeOpacity={0.78}
              style={[styles.headerBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              accessibilityLabel="Open Scan History"
            >
              <Ionicons name="time-outline" size={16} color={colors.primaryAccent} />
            </TouchableOpacity>
          )}
          {onOpenIntelligence && (
            <TouchableOpacity
              onPress={onOpenIntelligence}
              activeOpacity={0.78}
              style={[styles.guideBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Ionicons name="book-outline" size={15} color={colors.primaryAccent} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.primaryAccent, fontWeight: '600' }]}>
                {t.intel}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Real Summary Metrics Strip */}
      <View
        style={[
          styles.summaryCard,
          !isDark && SHADOWS.subtle,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.summaryCell}>
          <Text style={[TYPOGRAPHY.statNumber, { color: colors.text }]}>{alerts.length}</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
            {t.alerts}
          </Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
        <View style={styles.summaryCell}>
          <Text
            style={[
              TYPOGRAPHY.statNumber,
              { color: dailyStats.threatsBlocked > 0 ? colors.danger : colors.success },
            ]}
          >
            {dailyStats.threatsBlocked}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
            {t.threatsBlocked}
          </Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
        <View style={styles.summaryCell}>
          <Text style={[TYPOGRAPHY.statNumber, { color: colors.primaryAccent }]}>
            {dailyStats.messagesAnalyzed}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
            {t.messagesAnalyzed}
          </Text>
        </View>
      </View>

      {/* Search Bar */}
      <View
        style={[
          styles.searchBar,
          { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
        ]}
      >
        <Ionicons name="search-outline" size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={`${t.alerts}...`}
          placeholderTextColor={colors.inputPlaceholder}
          style={[styles.searchInput, { color: colors.inputText }]}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Chips with Live Counts */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {filters.map((f) => {
          const isActive = filterRisk === f.id;
          return (
            <TouchableOpacity
              key={f.id}
              onPress={() => setFilterRisk(f.id)}
              activeOpacity={0.78}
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
                  TYPOGRAPHY.caption,
                  {
                    color: isActive ? '#FFFFFF' : colors.textSecondary,
                    fontWeight: isActive ? '600' : '500',
                  },
                ]}
              >
                {f.label}
              </Text>
              <View
                style={[
                  styles.chipBadge,
                  {
                    backgroundColor: isActive
                      ? 'rgba(255,255,255,0.22)'
                      : colors.surfaceMuted,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipBadgeText,
                    { color: isActive ? '#FFFFFF' : colors.textMuted },
                  ]}
                >
                  {f.count}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Results Header */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.text }]}>
          {filterRisk === 'ALL' ? 'Recent security events' : `${filterRisk} alerts`}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
          {filteredAlerts.length}
        </Text>
      </View>

      {/* Activity Feed */}
      <View style={styles.feed}>
        {filteredAlerts.length > 0 ? (
          filteredAlerts.map((alert) => (
            <ThreatCardNative
              key={alert.id}
              alert={alert}
              onViewAnalysis={onViewDetails}
            />
          ))
        ) : (
          <View style={{ marginTop: SPACING.sm }}>
            <EmptyState
              icon="shield-checkmark-outline"
              title={query.trim() ? 'No matching alerts' : t.noData}
              description={
                query.trim()
                  ? 'Try clearing your search or switching the risk filter.'
                  : 'Automatic SMS and notification warnings appear here in real time. Manual checks are saved in Scan History.'
              }
              actionLabel={
                query.trim()
                  ? t.clearAll
                  : onOpenHistory
                  ? 'Open Scan History'
                  : undefined
              }
              onAction={query.trim() ? () => setQuery('') : onOpenHistory}
            />
          </View>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.sm,
    height: 36,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.md,
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 28,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.sm,
    height: 42,
    marginBottom: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    paddingVertical: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  chipBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  chipBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  feed: {
    gap: SPACING.xs,
  },
});
