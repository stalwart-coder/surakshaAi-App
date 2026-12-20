import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSecurity } from '../../store/securityStore';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';
import {
  getRealProtectionSnapshot,
  ProtectionSnapshot,
  subscribeProtectionRefresh,
} from '../../services/monitoring/protectionStatusService';
import { SurakshaLogo } from '../ui/SurakshaLogo';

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
  onOpenLanguage,
}) => {
  const insets = useSafeAreaInsets();
  const { alerts, protectionActive, language } = useSecurity();
  const { colors } = useTheme();

  const unreadAlerts = alerts.filter((a) => !a.isRead).length;
  const [snapshot, setSnapshot] = useState<ProtectionSnapshot | null>(null);

  const refreshStatus = useCallback(() => {
    getRealProtectionSnapshot().then(setSnapshot).catch(() => {});
  }, []);

  useEffect(() => {
    refreshStatus();
    return subscribeProtectionRefresh(refreshStatus);
  }, [refreshStatus, protectionActive]);

  const trulyProtected = snapshot?.state === 'ACTIVE_OPERATING';
  const dotColor =
    snapshot?.state === 'ACTIVE_OPERATING'
      ? colors.success
      : snapshot?.state === 'ERROR'
      ? colors.danger
      : colors.warning;
  const statusLabel = snapshot?.label || (protectionActive ? 'Checking status...' : 'Protection paused');

  if (isSubView) {
    return (
      <View
        style={[
          styles.subHeaderContainer,
          {
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
            paddingTop: Math.max(insets.top, 8) + 6,
          },
        ]}
      >
        <TouchableOpacity
          onPress={onBack}
          activeOpacity={0.7}
          style={[styles.iconButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.subTitleContainer}>
          <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]} numberOfLines={1}>
            {title || 'Details'}
          </Text>
          {subtitle ? (
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {onOpenSOS ? (
          <TouchableOpacity
            onPress={onOpenSOS}
            activeOpacity={0.75}
            style={[styles.helpBtn, { backgroundColor: colors.dangerSurface, borderColor: colors.dangerBorder }]}
          >
            <Ionicons name="call-outline" size={14} color={colors.danger} />
            <Text style={[TYPOGRAPHY.caption, { color: colors.danger, fontWeight: '600' }]}>Help</Text>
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
          backgroundColor: colors.card,
          borderBottomColor: colors.border,
          paddingTop: Math.max(insets.top, 8) + 6,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.brandSection}>
          <SurakshaLogo size={34} />
          <View style={styles.brandTextBlock}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, fontWeight: '700', letterSpacing: 0.2 }]}>
              SURAKSHA AI
            </Text>
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: dotColor },
                ]}
              />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                {statusLabel}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.actionButtonsRow}>
          {onOpenLanguage && (
            <TouchableOpacity
              onPress={onOpenLanguage}
              activeOpacity={0.7}
              style={[styles.langBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="language-outline" size={15} color={colors.textSecondary} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
                {language === 'hi' ? 'HI' : language === 'gu' ? 'GU' : 'EN'}
              </Text>
            </TouchableOpacity>
          )}

          {onOpenAlerts && (
            <TouchableOpacity
              onPress={onOpenAlerts}
              activeOpacity={0.7}
              style={[styles.iconButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={18} color={colors.text} />
              {unreadAlerts > 0 && (
                <View style={[styles.badgePill, { backgroundColor: colors.danger }]}>
                  <Text style={styles.badgeText}>{unreadAlerts > 9 ? '9+' : unreadAlerts}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          {onOpenSettings && (
            <TouchableOpacity
              onPress={onOpenSettings}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[styles.iconButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <Ionicons name="settings-outline" size={18} color={colors.text} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  mainHeaderContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  brandTextBlock: {
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: RADIUS.full,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    zIndex: 10,
  },
  langBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badgePill: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  subHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    gap: SPACING.md,
  },
  subTitleContainer: {
    flex: 1,
  },
  helpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 34,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  placeholderBtn: {
    width: 36,
  },
});
