import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SecurityAlert } from '../../types/security';
import { RiskBadgeNative } from './RiskBadgeNative';
import { useSecurity } from '../../store/securityStore';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';

interface ThreatCardProps {
  alert: SecurityAlert;
  onViewAnalysis?: (alert: SecurityAlert) => void;
}

export const ThreatCardNative: React.FC<ThreatCardProps> = ({ alert, onViewAnalysis }) => {
  const { markAlertSaved, markAlertReported } = useSecurity();
  const { colors } = useTheme();

  const getSourceIcon = () => {
    switch (alert.sourceType) {
      case 'CALL_GUARD':
        return <Ionicons name="call" size={14} color={colors.danger} />;
      case 'LINK':
        return <Ionicons name="link" size={14} color={colors.accentAmber} />;
      case 'SCREENSHOT':
        return <Ionicons name="image" size={14} color={colors.accentPurple} />;
      default:
        return <Ionicons name="chatbubble" size={14} color={colors.accentBlue} />;
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={[styles.sourceIconBox, { backgroundColor: colors.surface }]}>
            {getSourceIcon()}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>{alert.category}</Text>
            <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text, marginTop: 1 }]} numberOfLines={1}>
              {alert.title}
            </Text>
          </View>
        </View>
        <RiskBadgeNative level={alert.riskLevel} size="sm" />
      </View>

      <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: SPACING.xs }]} numberOfLines={2}>
        {alert.summary}
      </Text>

      {/* Action Footer */}
      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>{alert.timestamp}</Text>

        <View style={styles.actions}>
          {!alert.evidenceSaved ? (
            <TouchableOpacity
              onPress={() => markAlertSaved(alert.id)}
              style={styles.actionBtn}
            >
              <Ionicons name="bookmark-outline" size={13} color={colors.textSecondary} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, fontWeight: '700' }]}>Save</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.actionBtn}>
              <Ionicons name="checkmark-circle" size={13} color={colors.success} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.success, fontWeight: '700' }]}>Saved</Text>
            </View>
          )}

          {!alert.isReported ? (
            <TouchableOpacity
              onPress={() => markAlertReported(alert.id)}
              style={styles.actionBtn}
            >
              <Ionicons name="flag-outline" size={13} color={colors.danger} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.danger, fontWeight: '700' }]}>Report</Text>
            </TouchableOpacity>
          ) : (
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>Reported</Text>
          )}

          {onViewAnalysis && (
            <TouchableOpacity
              onPress={() => onViewAnalysis(alert)}
              style={[styles.detailBtn, { backgroundColor: colors.primaryMuted }]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '800' }]}>Details</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    marginVertical: SPACING.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: SPACING.xs,
  },
  sourceIconBox: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.sm,
    paddingTop: SPACING.xs,
    borderTopWidth: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  detailBtn: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
});
