import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RiskLevel } from '../../types/security';
import { RISK_TOKENS, RADIUS } from '../../theme/tokens';
import { TYPOGRAPHY } from '../../theme/typography';

interface RiskBadgeProps {
  level: RiskLevel;
  size?: 'sm' | 'md' | 'lg';
  compact?: boolean;
  showIcon?: boolean;
}

export const RiskBadgeNative: React.FC<RiskBadgeProps> = ({ level, size = 'md', compact = false, showIcon = true }) => {
  const token = RISK_TOKENS[level] || RISK_TOKENS.LOW;
  const isSmall = compact || size === 'sm';
  const isLarge = size === 'lg';

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: token.surfaceColor,
          borderColor: token.borderColor,
          paddingHorizontal: isSmall ? 8 : isLarge ? 14 : 10,
          paddingVertical: isSmall ? 2 : isLarge ? 6 : 4,
        },
      ]}
    >
      {showIcon && (
        <Ionicons
          name={token.iconName}
          size={isSmall ? 12 : isLarge ? 16 : 14}
          color={token.color}
          style={{ marginRight: 4 }}
        />
      )}
      <Text
        style={[
          TYPOGRAPHY.riskLabel,
          {
            color: token.color,
            fontSize: isSmall ? 11 : isLarge ? 13 : 12,
          },
        ]}
      >
        {token.label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
});
