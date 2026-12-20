import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ManipulationTactic } from '../../types/security';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';

interface ManipulationRadarProps {
  tactics: ManipulationTactic[];
}

export const ManipulationRadarNative: React.FC<ManipulationRadarProps> = ({ tactics }) => {
  const { colors } = useTheme();

  if (!tactics || tactics.length === 0) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.successSurface, borderColor: colors.success }]}>
        <Ionicons name="shield-checkmark" size={16} color={colors.success} style={{ marginRight: 6 }} />
        <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.success, flex: 1 }]}>
          No coercive manipulation triggers detected. Communication appears natural.
        </Text>
      </View>
    );
  }

  const getTacticIcon = (iconName: string) => {
    switch (iconName) {
      case 'ShieldAlert':
        return <Ionicons name="shield-outline" size={16} color={colors.danger} />;
      case 'ClockAlert':
        return <Ionicons name="time-outline" size={16} color={colors.warning} />;
      case 'BadgeAlert':
        return <Ionicons name="ribbon-outline" size={16} color={colors.accentPurple} />;
      case 'UserX':
        return <Ionicons name="person-remove-outline" size={16} color={colors.danger} />;
      case 'HeartCrack':
        return <Ionicons name="heart-dislike-outline" size={16} color={colors.accentRose} />;
      case 'Sparkles':
        return <Ionicons name="sparkles-outline" size={16} color={colors.accentAmber} />;
      default:
        return <Ionicons name="key-outline" size={16} color={colors.danger} />;
    }
  };

  const getIntensityBadge = (intensity: ManipulationTactic['intensity']) => {
    const isExtreme = intensity === 'EXTREME';
    const isHigh = intensity === 'HIGH';
    return {
      color: isExtreme ? colors.danger : isHigh ? colors.accentAmber : colors.warning,
      bg: isExtreme ? colors.dangerSurface : colors.warningSurface,
    };
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.text }]}>
          Manipulation Indicators
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: colors.danger, fontWeight: '600' }]}>
          {tactics.length} {tactics.length === 1 ? 'signal' : 'signals'}
        </Text>
      </View>

      <View style={{ gap: SPACING.sm }}>
        {tactics.map((tactic) => {
          const badge = getIntensityBadge(tactic.intensity);
          return (
            <View
              key={tactic.id}
              style={[styles.tacticCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <View style={styles.cardHeader}>
                <View style={styles.iconAndName}>
                  <View style={[styles.iconCircle, { backgroundColor: colors.surface }]}>
                    {getTacticIcon(tactic.icon)}
                  </View>
                  <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text }]}>{tactic.name}</Text>
                </View>
                <View style={[styles.intensityBadge, { backgroundColor: badge.bg }]}>
                  <Text style={[TYPOGRAPHY.caption, { color: badge.color, fontWeight: '800' }]}>
                    {tactic.intensity}
                  </Text>
                </View>
              </View>

              <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: SPACING.xs }]}>
                {tactic.description}
              </Text>

              {tactic.matchedSnippets && tactic.matchedSnippets.length > 0 && (
                <View style={styles.snippetsRow}>
                  {tactic.matchedSnippets.map((snippet, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.snippetTag,
                        { backgroundColor: colors.dangerSurface, borderColor: colors.dangerBorder },
                      ]}
                    >
                      <Text style={[TYPOGRAPHY.codeSnippet, { color: colors.dangerText }]}>"{snippet}"</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: SPACING.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  tacticCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconAndName: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  intensityBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  snippetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: SPACING.sm,
  },
  snippetTag: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  emptyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
  },
});
