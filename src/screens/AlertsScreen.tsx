import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SecurityAlert } from '../types/security';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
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
  const { alerts, dailyStats, t } = useSecurity();
  const { colors } = useTheme();
  const [filterRisk, setFilterRisk] = useState<string>('ALL');

  const filters = [
    { id: 'ALL', label: t.activity },
    { id: 'CRITICAL', label: t.critical },
    { id: 'HIGH', label: t.highRisk },
    { id: 'SUSPICIOUS', label: t.suspicious },
  ];

  const filteredAlerts =
    filterRisk === 'ALL'
      ? alerts
      : alerts.filter((a) => a.riskLevel === filterRisk);

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>{t.alerts}</Text>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
              {dailyStats.threatsBlocked} {t.threatsBlocked} · {dailyStats.messagesAnalyzed} {t.messagesAnalyzed}
            </Text>
          </View>
          {onOpenIntelligence && (
            <TouchableOpacity
              onPress={onOpenIntelligence}
              style={[styles.guideBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Ionicons name="book-outline" size={16} color={colors.primary} />
              <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>{t.intel}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {filters.map((f) => {
          const isActive = filterRisk === f.id;
          return (
            <TouchableOpacity
              key={f.id}
              onPress={() => setFilterRisk(f.id)}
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
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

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
          <View style={{ marginTop: SPACING.md }}>
            <EmptyState
              icon="shield-checkmark-outline"
              title="No background alerts yet"
              description="Automatic notification warnings appear here. Checked messages and links are saved in Scan History."
              actionLabel={onOpenHistory ? 'Open Scan History' : undefined}
              onAction={onOpenHistory}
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
    paddingBottom: 100,
  },
  header: {
    marginBottom: SPACING.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  guideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginVertical: SPACING.sm,
  },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  feed: {
    marginTop: SPACING.xs,
  },
});
