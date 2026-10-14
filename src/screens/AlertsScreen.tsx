import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { ThreatCardNative } from '../components/native/ThreatCardNative';
import { SecurityAlert } from '../types/security';

interface AlertsScreenProps {
  onViewDetails: (alert: SecurityAlert) => void;
  onOpenIntelligence?: () => void;
}

export const AlertsScreen: React.FC<AlertsScreenProps> = ({
  onViewDetails,
  onOpenIntelligence,
}) => {
  const { alerts, dailyStats } = useSecurity();
  const { colors, isDark } = useTheme();
  const [filterRisk, setFilterRisk] = useState<string>('ALL');

  const filteredAlerts = alerts.filter((alert) => {
    if (filterRisk !== 'ALL' && alert.riskLevel !== filterRisk) return false;
    return true;
  });

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Security Alert Center</Text>
            <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: 2 }]}>
              {alerts.length} threat signal{alerts.length === 1 ? '' : 's'} intercepted & isolated
            </Text>
          </View>
          {onOpenIntelligence && (
            <TouchableOpacity
              onPress={onOpenIntelligence}
              style={[styles.intelBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Ionicons name="book-outline" size={14} color={colors.primaryLight} style={{ marginRight: 4 }} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '700' }]}>
                Knowledge DB
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filter Chips */}
      <View style={styles.chipsRow}>
        {['ALL', 'CRITICAL', 'HIGH', 'SUSPICIOUS'].map((lvl) => {
          const isActive = filterRisk === lvl;
          return (
            <TouchableOpacity
              key={lvl}
              onPress={() => setFilterRisk(lvl)}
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
                  TYPOGRAPHY.subTextMedium,
                  { color: isActive ? '#ffffff' : colors.textSecondary },
                ]}
              >
                {lvl === 'ALL' ? 'All Threats' : lvl}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Alerts Feed */}
      <View style={styles.feed}>
        {filteredAlerts.length > 0 ? (
          filteredAlerts.map((alert) => (
            <ThreatCardNative key={alert.id} alert={alert} onViewAnalysis={onViewDetails} />
          ))
        ) : (
          <View style={styles.emptyBox}>
            <Ionicons name="shield-checkmark" size={48} color={colors.success} style={{ opacity: 0.7 }} />
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginTop: SPACING.sm }]}>
              No threats currently logged
            </Text>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 4, textAlign: 'center' }]}>
              Automatic background protection is monitoring your WhatsApp, Telegram, and SMS.
            </Text>
          </View>
        )}
      </View>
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
    marginBottom: SPACING.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  intelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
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
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  feed: {
    marginTop: SPACING.xs,
  },
  emptyBox: {
    paddingVertical: 60,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
