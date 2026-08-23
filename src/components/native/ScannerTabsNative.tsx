import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScanType } from '../../types/security';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';

interface ScannerTabsProps {
  activeType: ScanType;
  onSelectType: (type: ScanType) => void;
}

export const ScannerTabsNative: React.FC<ScannerTabsProps> = ({ activeType, onSelectType }) => {
  const { colors } = useTheme();

  const tabs: { id: ScanType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { id: 'TEXT', label: 'Message', icon: 'chatbox-ellipses-outline' },
    { id: 'SCREENSHOT', label: 'Screenshot', icon: 'image-outline' },
    { id: 'LINK', label: 'Link', icon: 'link-outline' },
    { id: 'PHONE', label: 'Phone', icon: 'call-outline' },
    { id: 'CALL_GUARD', label: 'Call Guard', icon: 'mic-outline' },
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContainer}
      style={styles.wrapper}
    >
      {tabs.map((tab) => {
        const isActive = activeType === tab.id;
        return (
          <TouchableOpacity
            key={tab.id}
            onPress={() => onSelectType(tab.id)}
            activeOpacity={0.75}
            style={[
              styles.tabBtn,
              {
                backgroundColor: isActive ? colors.primary : colors.card,
                borderColor: isActive ? colors.primaryLight : colors.border,
              },
            ]}
          >
            <Ionicons
              name={tab.icon}
              size={14}
              color={isActive ? '#ffffff' : colors.textSecondary}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                TYPOGRAPHY.subTextMedium,
                {
                  color: isActive ? '#ffffff' : colors.textSecondary,
                  fontWeight: isActive ? '800' : '600',
                },
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: SPACING.xs,
  },
  scrollContainer: {
    flexDirection: 'row',
    gap: SPACING.xs,
    paddingHorizontal: 2,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
});
