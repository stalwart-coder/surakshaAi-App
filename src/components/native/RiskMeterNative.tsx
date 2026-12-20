import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { RISK_TOKENS, RADIUS, SPACING } from '../../theme/tokens';
import { TYPOGRAPHY } from '../../theme/typography';
import { RiskLevel } from '../../types/security';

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
        <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.textSecondary }]}>
          Risk Score
        </Text>
        <View style={styles.scoreRow}>
          <Text style={[TYPOGRAPHY.statNumber, { color: token.color }]}>{score}</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}> / 100</Text>
        </View>
      </View>

      <View style={[styles.track, { backgroundColor: colors.surface }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.max(4, Math.min(100, score))}%`,
              backgroundColor: token.color,
            },
          ]}
        />
      </View>

      <View style={styles.labels}>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>Low (0–39)</Text>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>Medium (40–69)</Text>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>High (70–100)</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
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
    marginTop: 6,
  },
});
