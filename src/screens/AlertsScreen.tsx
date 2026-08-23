import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { ThreatCardNative } from '../components/native/ThreatCardNative';
import { SecurityAlert } from '../types/security';

export const AlertsScreen: React.FC<{ onViewDetails: (alert: SecurityAlert) => void }> = ({
  onViewDetails,
}) => {
  const { alerts } = useSecurity();
  const { colors } = useTheme();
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
        <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Security Alert Center</Text>
        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: 2 }]}>
          Chronological log of intercepted threat signals
        </Text>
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
            <Ionicons name="shield-checkmark" size={42} color={colors.success} style={{ opacity: 0.6 }} />
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginTop: SPACING.sm }]}>
              No matching alerts
            </Text>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 2 }]}>
              Your perimeter is safe and clear.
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
    alignItems: 'center',
    justifyContent: 'center',
  },
});
