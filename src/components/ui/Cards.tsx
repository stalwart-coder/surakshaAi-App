import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { RADIUS, SHADOWS, SPACING } from '../../theme/tokens';
import { TYPOGRAPHY } from '../../theme/typography';
import { RiskBadgeNative } from '../native/RiskBadgeNative';
import { RiskLevel } from '../../types/security';

export const FeatureCard: React.FC<{
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  compact?: boolean;
}> = ({ title, subtitle, icon, onPress, compact = false }) => {
  const { colors, isDark } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.78}
      style={[
        styles.featureCard,
        !isDark && SHADOWS.subtle,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          padding: compact ? SPACING.sm : SPACING.md,
        },
      ]}
    >
      <View style={styles.featureTopRow}>
        <View style={[styles.featureIconWell, { backgroundColor: colors.primaryMuted }]}>
          <Ionicons name={icon} size={20} color={colors.primaryAccent} />
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
      <View style={styles.featureTextWrap}>
        <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text }]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 3 }]} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

export const ActivityItem: React.FC<{
  title: string;
  category: string;
  timestamp: string;
  riskLevel: RiskLevel;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}> = ({ title, category, timestamp, riskLevel, icon = 'document-text-outline', onPress }) => {
  const { colors } = useTheme();
  const isThreat = riskLevel === 'CRITICAL' || riskLevel === 'HIGH' || riskLevel === 'SUSPICIOUS';
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[styles.activityRow, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View
        style={[
          styles.activityIconWell,
          { backgroundColor: isThreat ? colors.dangerSurface : colors.successSurface },
        ]}
      >
        <Ionicons
          name={icon}
          size={18}
          color={isThreat ? colors.danger : colors.success}
        />
      </View>
      <View style={{ flex: 1, paddingRight: SPACING.sm }}>
        <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 2 }]} numberOfLines={1}>
          {category} • {timestamp}
        </Text>
      </View>
      <RiskBadgeNative level={riskLevel} size="sm" showIcon={false} />
    </TouchableOpacity>
  );
};

export const PermissionCard: React.FC<{
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  granted: boolean;
  actionLabel?: string;
  onAction: () => void;
}> = ({ title, description, icon, granted, actionLabel = 'Allow Access', onAction }) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.permCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.permTop}>
        <View
          style={[
            styles.permIconWell,
            { backgroundColor: granted ? colors.successSurface : colors.primaryMuted },
          ]}
        >
          <Ionicons
            name={icon}
            size={20}
            color={granted ? colors.success : colors.primaryAccent}
          />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.permTitleRow}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, flex: 1 }]}>{title}</Text>
            <View
              style={[
                styles.statusTag,
                { backgroundColor: granted ? colors.successSurface : colors.warningSurface },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: granted ? colors.success : colors.warning, fontWeight: '600' },
                ]}
              >
                {granted ? 'Enabled' : 'Required'}
              </Text>
            </View>
          </View>
          <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 4 }]}>
            {description}
          </Text>
        </View>
      </View>

      {!granted ? (
        <TouchableOpacity
          onPress={onAction}
          activeOpacity={0.8}
          style={[styles.permBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[TYPOGRAPHY.buttonSecondary, { color: '#FFFFFF' }]}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export const SecurityStatusBanner: React.FC<{
  isActive: boolean;
  permissionMissing?: boolean;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ isActive, permissionMissing = false, subtitle, actionLabel, onAction }) => {
  const { colors, isDark } = useTheme();
  const statusColor = isActive ? colors.success : colors.warning;
  const bg = isActive ? colors.successSurface : colors.warningSurface;
  const border = isActive ? colors.successBorder : colors.warningBorder;

  return (
    <View
      style={[
        styles.statusBanner,
        !isDark && SHADOWS.subtle,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={styles.statusHeader}>
        <View style={[styles.statusBadgeWell, { backgroundColor: bg, borderColor: border }]}>
          <Ionicons
            name={isActive ? 'shield-checkmark-outline' : 'alert-circle-outline'}
            size={22}
            color={statusColor}
          />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.statusDotRow}>
            <View style={[styles.dot, { backgroundColor: statusColor }]} />
            <Text style={[TYPOGRAPHY.caption, { color: statusColor, fontWeight: '600' }]}>
              {isActive ? 'Protection Active' : permissionMissing ? 'Setup Required' : 'Protection Paused'}
            </Text>
          </View>
          <Text style={[TYPOGRAPHY.screenTitle, { fontSize: 18, lineHeight: 24, color: colors.text, marginTop: 2 }]}>
            {isActive
              ? 'Your protection is active'
              : permissionMissing
              ? 'Enable notification access'
              : 'Automatic monitoring paused'}
          </Text>
        </View>
      </View>

      <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: SPACING.sm }]}>
        {subtitle}
      </Text>

      {actionLabel && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          activeOpacity={0.82}
          style={[
            styles.statusBtn,
            { backgroundColor: isActive ? colors.surface : colors.primary, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              TYPOGRAPHY.buttonSecondary,
              { color: isActive ? colors.text : '#FFFFFF' },
            ]}
          >
            {actionLabel}
          </Text>
          <Ionicons
            name="arrow-forward"
            size={15}
            color={isActive ? colors.textSecondary : '#FFFFFF'}
          />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  featureCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    gap: SPACING.sm,
    minHeight: 122,
    justifyContent: 'space-between',
  },
  featureTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  featureTextWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  featureIconWell: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityRow: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  activityIconWell: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  permTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  permIconWell: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  permBtn: {
    marginTop: SPACING.md,
    height: 42,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBanner: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  statusBadgeWell: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: RADIUS.full,
  },
  statusBtn: {
    marginTop: SPACING.md,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
