import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SecurityAlert } from '../../types/security';
import { useSecurity } from '../../store/securityStore';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';
import { RiskBadgeNative } from './RiskBadgeNative';
import { showAlert } from '../../utils/alerts';

interface ThreatCardProps {
  alert: SecurityAlert;
  onViewAnalysis?: (alert: SecurityAlert) => void;
}

export const ThreatCardNative: React.FC<ThreatCardProps> = ({ alert, onViewAnalysis }) => {
  const { markAlertSaved, markAlertReported } = useSecurity();
  const { colors } = useTheme();

  const getSourceIcon = (): keyof typeof Ionicons.glyphMap => {
    switch (alert.sourceType) {
      case 'TEXT':
        return 'chatbox-ellipses-outline';
      case 'CALL_GUARD':
        return 'call-outline';
      case 'LINK':
        return 'link-outline';
      case 'SCREENSHOT':
        return 'image-outline';
      default:
        return 'shield-outline';
    }
  };

  return (
    <TouchableOpacity
      activeOpacity={0.78}
      onPress={() => onViewAnalysis && onViewAnalysis(alert)}
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={[styles.sourceIconBox, { backgroundColor: colors.surfaceMuted }]}>
            <Ionicons name={getSourceIcon()} size={16} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]} numberOfLines={1}>
              {alert.title}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 1 }]}>
              {alert.category} · {alert.timestamp}
            </Text>
          </View>
        </View>
        <RiskBadgeNative level={alert.riskLevel} compact />
      </View>

      <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: SPACING.sm }]} numberOfLines={2}>
        {alert.summary}
      </Text>

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => {
              markAlertSaved(alert.id);
              showAlert('Saved', 'Added to Evidence Vault.');
            }}
          >
            <Ionicons
              name={alert.evidenceSaved ? 'bookmark' : 'bookmark-outline'}
              size={15}
              color={alert.evidenceSaved ? colors.primary : colors.textSecondary}
            />
            <Text
              style={[
                TYPOGRAPHY.caption,
                { color: alert.evidenceSaved ? colors.primary : colors.textSecondary },
              ]}
            >
              {alert.evidenceSaved ? 'Saved' : 'Save'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => {
              markAlertReported(alert.id);
              showAlert('Reported', 'Thank you. This pattern has been flagged.');
            }}
          >
            <Ionicons
              name={alert.isReported ? 'flag' : 'flag-outline'}
              size={15}
              color={alert.isReported ? colors.warning : colors.textSecondary}
            />
            <Text
              style={[
                TYPOGRAPHY.caption,
                { color: alert.isReported ? colors.warning : colors.textSecondary },
              ]}
            >
              {alert.isReported ? 'Reported' : 'Report'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.detailLink}>
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>View details</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.primary} />
        </View>
      </View>
    </TouchableOpacity>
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
    gap: SPACING.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sourceIconBox: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
  },
  detailLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
});
