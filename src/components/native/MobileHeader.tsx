import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSecurity } from '../../store/securityStore';
import { useAuth } from '../../store/authStore';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';

interface MobileHeaderProps {
  title?: string;
  subtitle?: string;
  isSubView?: boolean;
  onBack?: () => void;
  onOpenSOS?: () => void;
  onOpenAlerts?: () => void;
  onOpenSettings?: () => void;
  onOpenHistory?: () => void;
  onOpenLanguage?: () => void;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  title,
  subtitle,
  isSubView = false,
  onBack,
  onOpenSOS,
  onOpenAlerts,
  onOpenSettings,
  onOpenHistory,
  onOpenLanguage,
}) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { alerts, protectionActive, language } = useSecurity();
  const { colors, isDark } = useTheme();

  const unreadAlerts = alerts.filter((a) => !a.isRead).length;

  if (isSubView) {
    return (
      <View
        style={[
          styles.subHeaderContainer,
          {
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
            paddingTop: Math.max(insets.top, 8) + 4,
          },
        ]}
      >
        <TouchableOpacity
          onPress={onBack}
          activeOpacity={0.7}
          style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.subTitleContainer}>
          <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, fontWeight: '800' }]} numberOfLines={1}>
            {title || 'Details'}
          </Text>
          {subtitle && (
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>

        {onOpenSOS ? (
          <TouchableOpacity
            onPress={onOpenSOS}
            activeOpacity={0.75}
            style={[styles.miniSosBtn, { backgroundColor: colors.danger }]}
          >
            <Ionicons name="warning" size={14} color="#ffffff" />
            <Text style={styles.miniSosText}>SOS</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.placeholderBtn} />
        )}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.mainHeaderContainer,
        {
          backgroundColor: colors.background,
          paddingTop: Math.max(insets.top, 8) + 6,
        },
      ]}
    >
      {/* Top Profile / Brand Row */}
      <View style={styles.topRow}>
        <View style={styles.userSection}>
          <TouchableOpacity
            onPress={onOpenSettings}
            activeOpacity={0.8}
            style={[
              styles.avatarCircle,
              {
                backgroundColor: colors.surface,
                borderColor: protectionActive ? colors.primary : colors.warning,
              },
            ]}
          >
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primaryLight, fontWeight: '900' }]}>
              {user?.name ? user.name.charAt(0).toUpperCase() : 'S'}
            </Text>
            <View
              style={[
                styles.avatarStatusDot,
                { backgroundColor: protectionActive ? colors.primary : colors.warning },
              ]}
            />
          </TouchableOpacity>

          <View style={styles.nameBlock}>
            <View style={styles.greetingRow}>
              <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, fontWeight: '800' }]}>
                Suraksha AI
              </Text>
              <View
                style={[
                  styles.shieldPill,
                  { backgroundColor: colors.primaryMuted, borderColor: colors.primary },
                ]}
              >
                <View style={styles.pulseDot} />
                <Text style={styles.shieldPillText}>
                  {protectionActive ? 'SHIELD ACTIVE' : 'PAUSED'}
                </Text>
              </View>
            </View>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              Digital Safety Companion
            </Text>
          </View>
        </View>

        {/* Action Icons */}
        <View style={styles.actionButtonsRow}>
          {onOpenLanguage && (
            <TouchableOpacity
              onPress={onOpenLanguage}
              activeOpacity={0.7}
              style={[styles.headerIconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="globe-outline" size={16} color={colors.textSecondary} />
              <Text style={[styles.langText, { color: colors.textSecondary }]}>
                {language === 'hi' ? 'HI' : 'EN'}
              </Text>
            </TouchableOpacity>
          )}

          {onOpenAlerts && (
            <TouchableOpacity
              onPress={onOpenAlerts}
              activeOpacity={0.7}
              style={[styles.headerIconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="notifications-outline" size={17} color={colors.text} />
              {unreadAlerts > 0 && (
                <View style={[styles.badgePill, { backgroundColor: colors.danger }]}>
                  <Text style={styles.badgeText}>{unreadAlerts}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  mainHeaderContainer: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  avatarStatusDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 10,
    height: 10,
    borderRadius: RADIUS.full,
    borderWidth: 1.5,
    borderColor: '#060a12',
  },
  nameBlock: {
    justifyContent: 'center',
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shieldPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: RADIUS.full,
    backgroundColor: '#10b981',
  },
  shieldPillText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#10b981',
    letterSpacing: 0.5,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    position: 'relative',
  },
  langText: {
    fontSize: 9,
    fontWeight: '800',
    marginLeft: 2,
  },
  badgePill: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  subHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subTitleContainer: {
    flex: 1,
    marginHorizontal: SPACING.sm,
  },
  miniSosBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  miniSosText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
  },
  placeholderBtn: {
    width: 36,
  },
});
