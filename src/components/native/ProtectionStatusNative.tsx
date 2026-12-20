import React from 'react';
import { View, Text, StyleSheet, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSecurity } from '../../store/securityStore';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';

export const ProtectionStatusNative: React.FC = () => {
  const { protectionActive, toggleProtection, dailyStats } = useSecurity();
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: protectionActive ? colors.successBorder : colors.border,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.iconAndText}>
          <View
            style={[
              styles.iconWrapper,
              {
                backgroundColor: protectionActive ? colors.successSoft : colors.surfaceMuted,
                borderColor: protectionActive ? colors.successBorder : colors.border,
              },
            ]}
          >
            <Ionicons
              name={protectionActive ? 'shield-checkmark-outline' : 'shield-outline'}
              size={22}
              color={protectionActive ? colors.success : colors.textMuted}
            />
          </View>

          <View style={styles.textContainer}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>
              {protectionActive ? 'Background monitoring active' : 'Background monitoring paused'}
            </Text>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
              {protectionActive
                ? 'Incoming SMS and chat alerts are screened locally.'
                : 'Enable monitoring to check incoming messages.'}
            </Text>
          </View>
        </View>

        <Switch
          value={protectionActive}
          onValueChange={toggleProtection}
          trackColor={{ false: colors.borderStrong, true: colors.primary }}
          thumbColor="#FFFFFF"
        />
      </View>

      <View
        style={[
          styles.metricsRow,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.metricBox}>
          <Text style={[TYPOGRAPHY.statNumber, { color: colors.text }]}>
            {dailyStats.messagesAnalyzed}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Messages checked</Text>
        </View>
        <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
        <View style={styles.metricBox}>
          <Text
            style={[
              TYPOGRAPHY.statNumber,
              { color: dailyStats.threatsBlocked > 0 ? colors.danger : colors.success },
            ]}
          >
            {dailyStats.threatsBlocked}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Threats flagged</Text>
        </View>
        <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
        <View style={styles.metricBox}>
          <Text style={[TYPOGRAPHY.statNumber, { color: colors.primary }]}>
            {dailyStats.linksInspected}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Links checked</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    marginVertical: SPACING.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  iconAndText: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconWrapper: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    marginRight: SPACING.md,
  },
  textContainer: {
    flex: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    marginTop: SPACING.md,
    borderWidth: 1,
  },
  metricBox: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricDivider: {
    width: 1,
    height: '70%',
    alignSelf: 'center',
  },
});
