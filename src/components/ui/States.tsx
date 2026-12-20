import React from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { RADIUS, SPACING } from '../../theme/tokens';
import { TYPOGRAPHY } from '../../theme/typography';

export const EmptyState: React.FC<{
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon = 'shield-checkmark-outline', title, description, actionLabel, onAction }) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.iconCircle, { backgroundColor: colors.surface }]}>
        <Ionicons name={icon} size={22} color={colors.textMuted} />
      </View>
      <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginTop: SPACING.sm, textAlign: 'center' }]}>
        {title}
      </Text>
      <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 4, textAlign: 'center' }]}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          style={[styles.emptyAction, { borderColor: colors.borderStrong, backgroundColor: colors.surface }]}
        >
          <Text style={[TYPOGRAPHY.buttonSecondary, { color: colors.primaryAccent }]}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export const LoadingState: React.FC<{ message?: string; subMessage?: string }> = ({
  message = 'Analysing message...',
  subMessage,
}) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.loadingCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <ActivityIndicator size="small" color={colors.primaryAccent} />
      <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginTop: SPACING.md }]}>
        {message}
      </Text>
      {subMessage ? (
        <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 4, textAlign: 'center' }]}>
          {subMessage}
        </Text>
      ) : null}
    </View>
  );
};

export const ErrorMessage: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => {
  const { colors } = useTheme();
  if (!message) return null;
  return (
    <View style={[styles.errorBanner, { backgroundColor: colors.dangerSurface, borderColor: colors.dangerBorder }]}>
      <Ionicons name="alert-circle-outline" size={18} color={colors.danger} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.dangerText }]}>{message}</Text>
        {onRetry ? (
          <TouchableOpacity onPress={onRetry} style={{ marginTop: 6 }}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.danger, fontWeight: '600' }]}>Try again</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  emptyCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyAction: {
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  loadingCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
});
