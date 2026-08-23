import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { RiskLevel } from '../../types/security';
import { useTheme } from '../../theme/ThemeContext';
import { RISK_TOKENS, RADIUS, SPACING } from '../../theme/tokens';
import { TYPOGRAPHY } from '../../theme/typography';

interface RiskMeterProps {
  score: number;
  level: RiskLevel;
}

export const RiskMeterNative: React.FC<RiskMeterProps> = ({ score, level }) => {
  const { colors } = useTheme();
  const token = RISK_TOKENS[level] || RISK_TOKENS.LOW;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary }]}>
          SURAKSHA THREAT PROBABILITY
        </Text>
        <View style={styles.scoreRow}>
          <Text style={[TYPOGRAPHY.statNumber, { color: token.color }]}>{score}%</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}> / 100</Text>
        </View>
      </View>

      {/* Progress Track */}
      <View style={[styles.track, { backgroundColor: colors.surface }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.max(6, Math.min(100, score))}%`,
              backgroundColor: token.color,
            },
          ]}
        />
      </View>

      {/* Threshold Labels */}
      <View style={styles.labels}>
        <Text style={[TYPOGRAPHY.caption, { color: RISK_TOKENS.SAFE.color }]}>Safe (0-19%)</Text>
        <Text style={[TYPOGRAPHY.caption, { color: RISK_TOKENS.SUSPICIOUS.color }]}>Suspicious (40-69%)</Text>
        <Text style={[TYPOGRAPHY.caption, { color: RISK_TOKENS.CRITICAL.color }]}>Critical (85-100%)</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginVertical: SPACING.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: SPACING.xs,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  track: {
    height: 8,
    width: '100%',
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.full,
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
});
