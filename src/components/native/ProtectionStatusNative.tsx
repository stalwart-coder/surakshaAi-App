import React from 'react';
import { View, Text, StyleSheet, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSecurity } from '../../store/securityStore';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';

export const ProtectionStatusNative: React.FC = () => {
  const { protectionActive, toggleProtection, t, dailyStats } = useSecurity();
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: protectionActive ? colors.primary : colors.warning,
        },
      ]}
    >
      {/* Top Status Header */}
      <View style={styles.topRow}>
        <View style={styles.iconAndText}>
          <View
            style={[
              styles.iconWrapper,
              {
                backgroundColor: protectionActive ? colors.primaryMuted : colors.warningSurface,
                borderColor: protectionActive ? colors.primary : colors.warning,
              },
            ]}
          >
            <Ionicons
              name={protectionActive ? 'shield-checkmark' : 'shield-half'}
              size={26}
              color={protectionActive ? colors.primaryLight : colors.warning}
            />
          </View>

          <View style={styles.textContainer}>
            <View style={styles.badgeRow}>
              <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>
                {protectionActive ? t.protectionActive : t.protectionAttention}
              </Text>
            </View>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 2 }]}>
              {protectionActive
                ? t.protectionStatusDesc
                : 'Protection paused. Tap switch to activate automatic background heuristics.'}
            </Text>
          </View>
        </View>

        <Switch
          value={protectionActive}
          onValueChange={toggleProtection}
          trackColor={{ false: colors.borderStrong, true: colors.primary }}
          thumbColor="#ffffff"
        />
      </View>

      {/* Metrics Row */}
      <View style={[styles.metricsRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.metricBox}>
          <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary }]}>MESSAGES</Text>
          <Text style={[TYPOGRAPHY.statNumber, { color: colors.text }]}>{dailyStats.messagesAnalyzed}</Text>
        </View>

        <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

        <View style={styles.metricBox}>
          <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.danger }]}>BLOCKED</Text>
          <Text style={[TYPOGRAPHY.statNumber, { color: colors.danger }]}>
            {dailyStats.threatsBlocked}
          </Text>
        </View>

        <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

        <View style={styles.metricBox}>
          <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.accentBlue }]}>LINKS</Text>
          <Text style={[TYPOGRAPHY.statNumber, { color: colors.accentBlue }]}>
            {dailyStats.linksInspected}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1.5,
    marginVertical: SPACING.xs,
    elevation: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconAndText: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: SPACING.xs,
  },
  iconWrapper: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    marginRight: SPACING.md,
  },
  textContainer: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.sm,
    marginTop: SPACING.md,
    borderWidth: 1,
  },
  metricBox: {
    flex: 1,
    alignItems: 'center',
  },
  metricDivider: {
    width: 1,
    height: '70%',
    alignSelf: 'center',
  },
});
