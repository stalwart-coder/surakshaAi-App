import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSecurity } from '../../store/securityStore';
import { useTheme } from '../../theme/ThemeContext';
import { RADIUS, SPACING } from '../../theme/tokens';

export type NativeTabType = 'home' | 'scan' | 'sos' | 'intel' | 'hub';

interface MobileTabBarProps {
  activeTab: NativeTabType;
  onSelectTab: (tab: NativeTabType) => void;
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({ activeTab, onSelectTab }) => {
  const insets = useSafeAreaInsets();
  const { alerts, t } = useSecurity();
  const { colors, isDark } = useTheme();

  const unreadAlerts = alerts.filter((a) => !a.isRead).length;

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingBottom: Math.max(insets.bottom, 6),
        },
      ]}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: isDark ? 'rgba(11, 19, 38, 0.96)' : 'rgba(255, 255, 255, 0.98)',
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
          <View style={[styles.iconWrapper, activeTab === 'home' && { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
            <Ionicons
              name={activeTab === 'home' ? 'shield-checkmark' : 'shield-outline'}
              size={20}
              color={activeTab === 'home' ? '#10b981' : colors.textMuted}
            />
          </View>
          <Text
            style={[
              styles.tabLabel,
              {
                color: activeTab === 'home' ? '#10b981' : colors.textMuted,
                fontWeight: activeTab === 'home' ? '800' : '600',
              },
            ]}
          >
            Home
          </Text>
        </TouchableOpacity>

        {/* Tab 2: Scan */}
        <TouchableOpacity
          onPress={() => onSelectTab('scan')}
          activeOpacity={0.7}
          style={styles.tabItem}
        >
          <View style={[styles.iconWrapper, activeTab === 'scan' && { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
            <Ionicons
              name={activeTab === 'scan' ? 'scan' : 'scan-outline'}
              size={20}
              color={activeTab === 'scan' ? '#38bdf8' : colors.textMuted}
            />
          </View>
          <Text
            style={[
              styles.tabLabel,
              {
                color: activeTab === 'scan' ? '#38bdf8' : colors.textMuted,
                fontWeight: activeTab === 'scan' ? '800' : '600',
              },
            ]}
          >
            Scan
          </Text>
        </TouchableOpacity>

        {/* Tab 3: Center SOS */}
        <TouchableOpacity
          onPress={() => onSelectTab('sos')}
          activeOpacity={0.85}
          style={styles.sosCenterItem}
        >
          <View style={[styles.sosOuterRing, { borderColor: 'rgba(239, 68, 68, 0.3)' }]}>
            <View style={[styles.sosButton, { backgroundColor: colors.danger }]}>
              <Ionicons name="warning" size={22} color="#ffffff" />
            </View>
          </View>
          <Text style={[styles.sosLabel, { color: colors.danger }]}>
            SOS
          </Text>
        </TouchableOpacity>

        {/* Tab 4: Alerts */}
        <TouchableOpacity
          onPress={() => onSelectTab('intel')}
          activeOpacity={0.7}
          style={styles.tabItem}
        >
          <View style={[styles.iconWrapper, activeTab === 'intel' && { backgroundColor: 'rgba(168, 85, 247, 0.15)' }]}>
            <Ionicons
              name={activeTab === 'intel' ? 'notifications' : 'notifications-outline'}
              size={20}
              color={activeTab === 'intel' ? '#a855f7' : colors.textMuted}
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
                color: activeTab === 'intel' ? '#a855f7' : colors.textMuted,
                fontWeight: activeTab === 'intel' ? '800' : '600',
              },
            ]}
          >
            Alerts
          </Text>
        </TouchableOpacity>

        {/* Tab 5: More / Hub */}
        <TouchableOpacity
          onPress={() => onSelectTab('hub')}
          activeOpacity={0.7}
          style={styles.tabItem}
        >
          <View style={[styles.iconWrapper, activeTab === 'hub' && { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
            <Ionicons
              name={activeTab === 'hub' ? 'grid' : 'grid-outline'}
              size={20}
              color={activeTab === 'hub' ? '#f59e0b' : colors.textMuted}
            />
          </View>
          <Text
            style={[
              styles.tabLabel,
              {
                color: activeTab === 'hub' ? '#f59e0b' : colors.textMuted,
                fontWeight: activeTab === 'hub' ? '800' : '600',
              },
            ]}
          >
            More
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
    paddingTop: 4,
    zIndex: 99,
    backgroundColor: 'transparent',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 60,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    paddingHorizontal: 6,
    elevation: 12,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  iconWrapper: {
    width: 34,
    height: 26,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  tabLabel: {
    fontSize: 10,
    marginTop: 2,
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
    top: -12,
  },
  sosOuterRing: {
    padding: 3,
    borderRadius: RADIUS.full,
    borderWidth: 2,
  },
  sosButton: {
    width: 44,
    height: 44,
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
    letterSpacing: 0.6,
  },
});
