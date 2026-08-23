import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSecurity } from '../../store/securityStore';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';

export type NativeTabType = 'home' | 'scan' | 'sos' | 'intel' | 'hub';

interface MobileTabBarProps {
  activeTab: NativeTabType;
  onSelectTab: (tab: NativeTabType) => void;
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({ activeTab, onSelectTab }) => {
  const { alerts, t } = useSecurity();
  const { colors, isDark } = useTheme();

  const unreadAlerts = alerts.filter((a) => !a.isRead).length;

  return (
    <View style={[styles.wrapper, { backgroundColor: 'transparent' }]}>
      <View
        style={[
          styles.container,
          {
            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.96)',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)',
          },
        ]}
      >
        {/* Tab 1: Home */}
        <TouchableOpacity
          onPress={() => onSelectTab('home')}
          activeOpacity={0.7}
          style={styles.tabItem}
        >
          <View style={[styles.iconWrapper, activeTab === 'home' && { backgroundColor: colors.primaryMuted }]}>
            <Ionicons
              name={activeTab === 'home' ? 'shield-checkmark' : 'shield-outline'}
              size={20}
              color={activeTab === 'home' ? colors.primaryLight : colors.textMuted}
            />
          </View>
          <Text
            style={[
              styles.tabLabel,
              {
                color: activeTab === 'home' ? colors.primaryLight : colors.textMuted,
                fontWeight: activeTab === 'home' ? '800' : '500',
              },
            ]}
          >
            {t.home || 'Shield'}
          </Text>
        </TouchableOpacity>

        {/* Tab 2: Scanner AI */}
        <TouchableOpacity
          onPress={() => onSelectTab('scan')}
          activeOpacity={0.7}
          style={styles.tabItem}
        >
          <View style={[styles.iconWrapper, activeTab === 'scan' && { backgroundColor: colors.primaryMuted }]}>
            <Ionicons
              name={activeTab === 'scan' ? 'scan-circle' : 'scan-outline'}
              size={20}
              color={activeTab === 'scan' ? colors.primaryLight : colors.textMuted}
            />
          </View>
          <Text
            style={[
              styles.tabLabel,
              {
                color: activeTab === 'scan' ? colors.primaryLight : colors.textMuted,
                fontWeight: activeTab === 'scan' ? '800' : '500',
              },
            ]}
          >
            {t.scan || 'Scanner'}
          </Text>
        </TouchableOpacity>

        {/* Tab 3: SOS Center Elevated Button */}
        <TouchableOpacity
          onPress={() => onSelectTab('sos')}
          activeOpacity={0.85}
          style={styles.sosCenterItem}
        >
          <View style={[styles.sosOuterRing, { borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.2)' }]}>
            <View
              style={[
                styles.sosButton,
                {
                  backgroundColor: colors.danger,
                  shadowColor: colors.danger,
                },
              ]}
            >
              <Ionicons name="warning" size={22} color="#ffffff" />
            </View>
          </View>
          <Text style={[styles.sosLabel, { color: colors.danger }]}>
            SOS
          </Text>
        </TouchableOpacity>

        {/* Tab 4: Threat Intel / Alerts */}
        <TouchableOpacity
          onPress={() => onSelectTab('intel')}
          activeOpacity={0.7}
          style={styles.tabItem}
        >
          <View style={[styles.iconWrapper, activeTab === 'intel' && { backgroundColor: colors.primaryMuted }]}>
            <Ionicons
              name={activeTab === 'intel' ? 'radio' : 'radio-outline'}
              size={20}
              color={activeTab === 'intel' ? colors.primaryLight : colors.textMuted}
            />
            {unreadAlerts > 0 && (
              <View style={[styles.tabBadge, { backgroundColor: colors.danger }]}>
                <Text style={styles.tabBadgeText}>{unreadAlerts}</Text>
              </View>
            )}
          </View>
          <Text
            style={[
              styles.tabLabel,
              {
                color: activeTab === 'intel' ? colors.primaryLight : colors.textMuted,
                fontWeight: activeTab === 'intel' ? '800' : '500',
              },
            ]}
          >
            {t.intel || 'Radar'}
          </Text>
        </TouchableOpacity>

        {/* Tab 5: Hub / Settings */}
        <TouchableOpacity
          onPress={() => onSelectTab('hub')}
          activeOpacity={0.7}
          style={styles.tabItem}
        >
          <View style={[styles.iconWrapper, activeTab === 'hub' && { backgroundColor: colors.primaryMuted }]}>
            <Ionicons
              name={activeTab === 'hub' ? 'grid' : 'grid-outline'}
              size={20}
              color={activeTab === 'hub' ? colors.primaryLight : colors.textMuted}
            />
          </View>
          <Text
            style={[
              styles.tabLabel,
              {
                color: activeTab === 'hub' ? colors.primaryLight : colors.textMuted,
                fontWeight: activeTab === 'hub' ? '800' : '500',
              },
            ]}
          >
            Hub
          </Text>
        </TouchableOpacity>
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
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    paddingTop: 4,
    zIndex: 99,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 64,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    paddingHorizontal: 6,
    elevation: 12,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconWrapper: {
    width: 34,
    height: 28,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  tabLabel: {
    fontSize: 10,
    marginTop: 2,
    letterSpacing: 0.2,
  },
  tabBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  tabBadgeText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
  },
  sosCenterItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    top: -14,
  },
  sosOuterRing: {
    padding: 3,
    borderRadius: RADIUS.full,
    borderWidth: 2,
  },
  sosButton: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.full,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
  },
  sosLabel: {
    fontSize: 9,
    fontWeight: '900',
    marginTop: 1,
    letterSpacing: 0.8,
  },
});
