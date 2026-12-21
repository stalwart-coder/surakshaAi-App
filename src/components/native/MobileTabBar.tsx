import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSecurity } from '../../store/securityStore';
import { useTheme } from '../../theme/ThemeContext';
import { RADIUS, SPACING } from '../../theme/tokens';

export type NativeTabType = 'home' | 'scan' | 'intel' | 'protection' | 'hub' | 'sos';

interface MobileTabBarProps {
  activeTab: NativeTabType;
  onSelectTab: (tab: NativeTabType) => void;
}

const TABS: Array<{
  key: NativeTabType;
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
  isEmergency?: boolean;
}> = [
  { key: 'home', label: 'Home', activeIcon: 'home', inactiveIcon: 'home-outline' },
  { key: 'scan', label: 'Scan', activeIcon: 'scan', inactiveIcon: 'scan-outline' },
  { key: 'intel', label: 'Activity', activeIcon: 'time', inactiveIcon: 'time-outline' },
  { key: 'protection', label: 'Protection', activeIcon: 'shield-checkmark', inactiveIcon: 'shield-checkmark-outline' },
  { key: 'hub', label: 'Profile', activeIcon: 'person', inactiveIcon: 'person-outline' },
];

export const MobileTabBar: React.FC<MobileTabBarProps> = ({ activeTab, onSelectTab }) => {
  const insets = useSafeAreaInsets();
  const { alerts, t } = useSecurity();
  const { colors } = useTheme();

  const labelMap: Record<NativeTabType, string> = {
    home: t.home,
    scan: t.scan,
    intel: t.activity,
    protection: t.protection,
    hub: t.profile,
    sos: t.sos,
  };

  const unreadAlerts = alerts.filter((a) => !a.isRead).length;

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 6),
        },
      ]}
    >
      <View style={styles.container}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const activeColor = tab.isEmergency ? colors.danger : colors.primaryAccent;
          const tintColor = isActive
            ? activeColor
            : tab.isEmergency
            ? colors.danger
            : colors.textMuted;

          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSelectTab(tab.key);
              }}
              activeOpacity={0.75}
              style={styles.tabItem}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={labelMap[tab.key] || tab.label}
            >
              <View
                style={[
                  styles.iconWrapper,
                  isActive && {
                    backgroundColor: tab.isEmergency ? colors.dangerSurface : colors.primaryMuted,
                  },
                ]}
              >
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.inactiveIcon}
                  size={20}
                  color={tintColor}
                />
                {tab.key === 'intel' && unreadAlerts > 0 && (
                  <View style={[styles.tabBadge, { backgroundColor: colors.danger }]}>
                    <Text style={styles.tabBadgeText}>{unreadAlerts > 9 ? '9+' : unreadAlerts}</Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: isActive ? activeColor : colors.textMuted,
                    fontWeight: isActive ? '600' : '500',
                  },
                ]}
                numberOfLines={1}
              >
                {labelMap[tab.key] || tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    paddingTop: 6,
    zIndex: 99,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 56,
    paddingHorizontal: SPACING.xs,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  iconWrapper: {
    width: 40,
    height: 28,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  tabBadge: {
    position: 'absolute',
    top: 0,
    right: 4,
    minWidth: 15,
    height: 15,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
});
