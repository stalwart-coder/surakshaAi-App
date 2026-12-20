import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';

interface VerificationChecklistProps {
  steps: string[];
  title?: string;
}

export const VerificationChecklistNative: React.FC<VerificationChecklistProps> = ({
  steps,
  title = 'Recommended Steps',
}) => {
  const { colors } = useTheme();
  const [checkedIndices, setCheckedIndices] = useState<number[]>([]);

  const toggleCheck = (idx: number) => {
    if (checkedIndices.includes(idx)) {
      setCheckedIndices(checkedIndices.filter((i) => i !== idx));
    } else {
      setCheckedIndices([...checkedIndices, idx]);
    }
  };

  const isAllDone = steps.length > 0 && checkedIndices.length === steps.length;

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.primaryAccent} style={{ marginRight: 6 }} />
          <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.text }]}>{title}</Text>
        </View>
        <Text style={[TYPOGRAPHY.caption, { color: colors.primaryAccent, fontWeight: '600' }]}>
          {checkedIndices.length} / {steps.length}
        </Text>
      </View>

      <View style={{ gap: SPACING.sm }}>
        {steps.map((step, idx) => {
          const isDone = checkedIndices.includes(idx);
          return (
            <TouchableOpacity
              key={idx}
              onPress={() => toggleCheck(idx)}
              activeOpacity={0.7}
              style={[
                styles.stepItem,
                {
                  backgroundColor: isDone ? colors.successSurface : colors.surface,
                  borderColor: isDone ? colors.success : colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    backgroundColor: isDone ? colors.primary : 'transparent',
                    borderColor: isDone ? colors.primary : colors.borderStrong,
                  },
                ]}
              >
                {isDone && <Ionicons name="checkmark" size={12} color="#ffffff" />}
              </View>
              <Text
                style={[
                  TYPOGRAPHY.bodyMedium,
                  {
                    color: isDone ? colors.textMuted : colors.text,
                    textDecorationLine: isDone ? 'line-through' : 'none',
                    flex: 1,
                  },
                ]}
              >
                {step}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {isAllDone && (
        <View style={[styles.completedBanner, { backgroundColor: colors.successSurface, borderColor: colors.success }]}>
          <Ionicons name="checkmark-circle" size={16} color={colors.success} style={{ marginRight: 6 }} />
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.success }]}>
            All safety verification steps completed!
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1,
    marginVertical: SPACING.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
    marginTop: 1,
  },
  completedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    marginTop: SPACING.sm,
    borderWidth: 1,
  },
});
