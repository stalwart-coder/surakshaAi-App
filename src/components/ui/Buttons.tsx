import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import { RADIUS, SPACING, TOUCH_TARGET } from '../../theme/tokens';
import { TYPOGRAPHY } from '../../theme/typography';

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'primary' | 'danger' | 'accent';
  style?: ViewStyle;
}

export const PrimaryButton: React.FC<ButtonProps> = ({
  label,
  onPress,
  disabled = false,
  loading = false,
  icon,
  variant = 'primary',
  style,
}) => {
  const { colors } = useTheme();
  const bg =
    variant === 'danger'
      ? colors.danger
      : variant === 'accent'
      ? colors.primaryAccent
      : colors.primary;

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled || loading}
      activeOpacity={0.82}
      style={[
        styles.primary,
        {
          backgroundColor: bg,
          opacity: disabled || loading ? 0.5 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color="#FFFFFF" />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color="#FFFFFF" />}
          <Text style={[TYPOGRAPHY.buttonPrimary, styles.primaryText]}>{label}</Text>
        </>
      )}
    </TouchableOpacity>
  );
};

export const SecondaryButton: React.FC<Omit<ButtonProps, 'variant'>> = ({
  label,
  onPress,
  disabled = false,
  loading = false,
  icon,
  style,
}) => {
  const { colors } = useTheme();
  const handlePress = () => {
    Haptics.selectionAsync().catch(() => {});
    onPress();
  };
  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled || loading}
      activeOpacity={0.75}
      style={[
        styles.secondary,
        {
          backgroundColor: colors.card,
          borderColor: colors.borderStrong,
          opacity: disabled || loading ? 0.5 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.primaryAccent} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={17} color={colors.text} />}
          <Text style={[TYPOGRAPHY.buttonSecondary, { color: colors.text }]}>{label}</Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  primary: {
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  primaryText: {
    color: '#FFFFFF',
  },
  secondary: {
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
});
