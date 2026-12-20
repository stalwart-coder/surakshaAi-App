import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { ScanType, SecurityAlert } from '../types/security';
import {
  getRealProtectionSnapshot,
  ProtectionSnapshot,
  subscribeProtectionRefresh,
} from '../services/monitoring/protectionStatusService';
import { syncAutoProtectionSettings } from '../services/native/notificationListenerModule';
import {
  SecurityStatusBanner,
  SectionHeader,
  FeatureCard,
  ActivityItem,
  EmptyState,
  PrimaryButton,
} from '../components/ui';

interface HomeScreenProps {
  onOpenScanType: (type: ScanType) => void;
  onOpenSOS: () => void;
  onViewAlertDetails: (alert: SecurityAlert) => void;
  onOpenGuide: () => void;
  onOpenHistory: () => void;
  onOpenVault?: () => void;
  onOpenFamily?: () => void;
  onOpenAssistant?: () => void;
  onOpenAutoProtection?: () => void;
}

const RAPID_SCAM_CHECKLIST = [
  'Did the caller demand action within 15 minutes or threaten arrest?',
  'Did they tell you to stay on the call and not speak to family?',
  'Did they ask for an OTP, UPI PIN, or verification payment?',
  'Did they ask you to install AnyDesk, QuickSupport, or a link APK?',
];

const SAFETY_TIPS = [
  'Police and CBI never conduct legal questioning or arrests over WhatsApp or video calls.',
  'You never need to enter your UPI PIN to receive money on any payment app.',
  'Electricity departments do not send disconnection notices from personal 10-digit mobile numbers.',
  'Never install screen-sharing apps on the instruction of an unknown caller.',
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onOpenScanType,
  onOpenSOS,
  onViewAlertDetails,
  onOpenGuide,
  onOpenHistory,
  onOpenVault,
  onOpenFamily,
  onOpenAssistant,
  onOpenAutoProtection,
}) => {
  const insets = useSafeAreaInsets();
  const { alerts, protectionActive, toggleProtection, dailyStats } = useSecurity();
  const { colors } = useTheme();

  const [snapshot, setSnapshot] = useState<ProtectionSnapshot | null>(null);
  const [checklistModalOpen, setChecklistModalOpen] = useState(false);
  const [checkedItems, setCheckedItems] = useState<number[]>([]);
  const [tipIndex, setTipIndex] = useState(0);

  const refreshProtection = useCallback(() => {
    getRealProtectionSnapshot().then(setSnapshot).catch(() => {});
  }, []);

  useEffect(() => {
    refreshProtection();
    return subscribeProtectionRefresh(refreshProtection);
  }, [refreshProtection, protectionActive]);

  const toggleChecklistItem = (index: number) => {
    setCheckedItems((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const handleToggleAutomaticProtection = async (nextVal: boolean) => {
    toggleProtection();
    await syncAutoProtectionSettings({
      smsProtection: nextVal,
      whatsappProtection: nextVal,
      telegramProtection: nextVal,
    }).catch(() => {});
    setTimeout(refreshProtection, 200);
  };

  const isHighRiskCheck = checkedItems.length >= 2;
  const androidPermissionMissing = snapshot?.state === 'PERMISSION_REQUIRED';
  const protectionReady = protectionActive && snapshot?.state === 'ACTIVE_OPERATING';
  const needsAttention = protectionActive && snapshot && snapshot.state !== 'ACTIVE_OPERATING';

  const recentAlerts = alerts.slice(0, 3);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingBottom: Math.max(insets.bottom, 16) + 90,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Protection Status Banner + Real ON/OFF Switch */}
      <SecurityStatusBanner
        isActive={protectionReady}
        permissionMissing={androidPermissionMissing}
        subtitle={
          !protectionActive
            ? 'Automatic monitoring is turned OFF. Manual scanning still works.'
            : needsAttention
            ? `Protection needs attention — ${snapshot?.description || 'check permissions.'}`
            : snapshot?.description || 'On-device scam analysis is active.'
        }
        actionLabel={needsAttention ? 'Fix permissions' : undefined}
        onAction={onOpenAutoProtection}
      />

      <View
        style={[
          styles.statsStrip,
          {
            backgroundColor: colors.card,
            borderColor: needsAttention ? colors.warningBorder : colors.border,
            paddingHorizontal: SPACING.md,
            paddingVertical: SPACING.sm,
            justifyContent: 'space-between',
          },
        ]}
      >
        <View style={{ flex: 1, paddingRight: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text }]}>
            Automatic Protection
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: needsAttention ? colors.warning : colors.textSecondary }]}>
            {!protectionActive
              ? 'OFF — background SMS & alert checks paused'
              : needsAttention
              ? 'Protection needs attention — tap Fix permissions'
              : 'ON — monitoring SMS, WhatsApp & Telegram'}
          </Text>
        </View>
        <Switch
          value={protectionActive}
          onValueChange={handleToggleAutomaticProtection}
          trackColor={{ false: colors.borderStrong, true: needsAttention ? colors.warning : colors.success }}
          thumbColor="#FFFFFF"
          accessibilityLabel="Toggle Automatic Protection"
        />
      </View>

      {/* 2. Summary Stats Strip */}
      <View
        style={[
          styles.statsStrip,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.statCell}>
          <Text style={[TYPOGRAPHY.statNumber, { color: colors.text }]}>
            {dailyStats.messagesAnalyzed}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Scanned</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
        <View style={styles.statCell}>
          <Text
            style={[
              TYPOGRAPHY.statNumber,
              { color: dailyStats.threatsBlocked > 0 ? colors.danger : colors.success },
            ]}
          >
            {dailyStats.threatsBlocked}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Flagged</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
        <View style={styles.statCell}>
          <Text style={[TYPOGRAPHY.statNumber, { color: colors.primary }]}>
            {dailyStats.linksInspected}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Links checked</Text>
        </View>
      </View>

      {/* 3. Main Actions */}
      <SectionHeader title="Security checks" actionLabel="Full scanner" onActionPress={() => onOpenScanType('TEXT')} />

      <View style={styles.grid}>
        <View style={styles.gridItem}>
          <FeatureCard
            title="Scan a Message"
            subtitle="Check SMS or chat text"
            icon="chatbox-ellipses-outline"
            onPress={() => onOpenScanType('TEXT')}
          />
        </View>
        <View style={styles.gridItem}>
          <FeatureCard
            title="Check a Link"
            subtitle="Inspect suspicious URLs"
            icon="link-outline"
            onPress={() => onOpenScanType('LINK')}
          />
        </View>
        <View style={styles.gridItem}>
          <FeatureCard
            title="Check a Phone Number"
            subtitle="Look up scam reports"
            icon="call-outline"
            onPress={() => onOpenScanType('PHONE')}
          />
        </View>
        <View style={styles.gridItem}>
          <FeatureCard
            title="Check a UPI ID"
            subtitle="Verify payment handles"
            icon="wallet-outline"
            onPress={() => onOpenScanType('UPI')}
          />
        </View>
        <View style={styles.gridItem}>
          <FeatureCard
            title="Scan a QR Code"
            subtitle="Inspect UPI & URL QRs"
            icon="qr-code-outline"
            onPress={() => onOpenScanType('QR')}
          />
        </View>
        <View style={styles.gridItem}>
          <FeatureCard
            title="Scan a Screenshot"
            subtitle="Read text from images"
            icon="image-outline"
            onPress={() => onOpenScanType('SCREENSHOT')}
          />
        </View>
        <View style={styles.gridItem}>
          <FeatureCard
            title="Scan Audio Message"
            subtitle="Check voice recordings"
            icon="mic-outline"
            onPress={() => onOpenScanType('CALL_GUARD')}
          />
        </View>
      </View>

      {/* 4. Quick Tools */}
      <SectionHeader title="Protection tools" actionLabel="How to use" onActionPress={onOpenGuide} />
      <View style={styles.quickToolsRow}>
        {onOpenVault && (
          <TouchableOpacity
            onPress={onOpenVault}
            activeOpacity={0.75}
            style={[styles.toolChip, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="folder-outline" size={18} color={colors.primary} />
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>Evidence Vault</Text>
          </TouchableOpacity>
        )}
        {onOpenFamily && (
          <TouchableOpacity
            onPress={onOpenFamily}
            activeOpacity={0.75}
            style={[styles.toolChip, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="people-outline" size={18} color={colors.primary} />
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>Family Circle</Text>
          </TouchableOpacity>
        )}
        {onOpenAssistant && (
          <TouchableOpacity
            onPress={onOpenAssistant}
            activeOpacity={0.75}
            style={[styles.toolChip, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="chatbubble-outline" size={18} color={colors.primary} />
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>Safety Assistant</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={() => setChecklistModalOpen(true)}
          activeOpacity={0.75}
          style={[styles.toolChip, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Ionicons name="call-outline" size={18} color={colors.warning} />
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>Suspicious Call Check</Text>
        </TouchableOpacity>
      </View>

      {/* 5. Recent Activity */}
      <SectionHeader title="Recent activity" actionLabel="View all" onActionPress={onOpenHistory} />

      {recentAlerts.length > 0 ? (
        <View style={styles.activityList}>
          {recentAlerts.map((item) => (
            <ActivityItem
              key={item.id}
              title={item.title}
              category={item.category || 'Message check'}
              timestamp={item.timestamp}
              riskLevel={item.riskLevel}
              icon={
                item.sourceType === 'LINK'
                  ? 'link-outline'
                  : item.sourceType === 'SCREENSHOT'
                    ? 'image-outline'
                    : item.sourceType === 'CALL_GUARD'
                      ? 'mic-outline'
                      : 'chatbox-ellipses-outline'
              }
              onPress={() => onViewAlertDetails(item)}
            />
          ))}
        </View>
      ) : (
        <EmptyState
          icon="shield-checkmark-outline"
          title="No scan history yet"
          description="Checked messages, links, and background alerts will appear here."
          actionLabel="Scan a message"
          onAction={() => onOpenScanType('TEXT')}
        />
      )}

      {/* 6. Safety Tip */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => setTipIndex((prev) => (prev + 1) % SAFETY_TIPS.length)}
        style={[styles.tipCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        <View style={styles.tipHeader}>
          <View style={styles.tipTitleRow}>
            <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>Safety guidance</Text>
          </View>
          <Text style={[TYPOGRAPHY.caption, { color: colors.primary }]}>Next tip</Text>
        </View>
        <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: SPACING.xs }]}>
          {SAFETY_TIPS[tipIndex]}
        </Text>
      </TouchableOpacity>

      {/* Suspicious Call Check Modal */}
      <Modal visible={checklistModalOpen} transparent animationType="slide">
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalBackdrop }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.text }]}>
                  Suspicious Call Check
                </Text>
                <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
                  Select any statements made during the call.
                </Text>
              </View>
              <TouchableOpacity onPress={() => setChecklistModalOpen(false)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: SPACING.xs, marginVertical: SPACING.md }}>
              {RAPID_SCAM_CHECKLIST.map((text, idx) => {
                const checked = checkedItems.includes(idx);
                return (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => toggleChecklistItem(idx)}
                    activeOpacity={0.75}
                    style={[
                      styles.modalCheckItem,
                      {
                        backgroundColor: checked ? colors.dangerSoft : colors.surface,
                        borderColor: checked ? colors.dangerBorder : colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={checked ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={checked ? colors.danger : colors.textMuted}
                    />
                    <Text style={[TYPOGRAPHY.subText, { color: colors.text, flex: 1 }]}>{text}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {isHighRiskCheck && (
              <View
                style={[
                  styles.dangerNotice,
                  { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder },
                ]}
              >
                <Ionicons name="warning-outline" size={20} color={colors.danger} />
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.cardTitle, { color: colors.dangerText }]}>
                    High signs of a scam call
                  </Text>
                  <Text style={[TYPOGRAPHY.subText, { color: colors.text, marginTop: 2 }]}>
                    Disconnect immediately. Police and banks never demand money or conduct trials over calls.
                  </Text>
                </View>
              </View>
            )}

            <PrimaryButton
              label={isHighRiskCheck ? 'Open Emergency Help' : 'Done'}
              variant={isHighRiskCheck ? 'danger' : 'primary'}
              onPress={() => {
                setChecklistModalOpen(false);
                if (isHighRiskCheck) onOpenSOS();
              }}
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    gap: SPACING.md,
  },
  statsStrip: {
    flexDirection: 'row',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    paddingVertical: SPACING.md,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statDivider: {
    width: 1,
    height: '65%',
    alignSelf: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  gridItem: {
    width: '50%',
    paddingHorizontal: 6,
    marginBottom: SPACING.sm,
  },
  quickToolsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  activityList: {
    gap: SPACING.xs,
  },
  tipCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
  },
  tipHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tipTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: SPACING.md,
  },
  modalCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  modalCheckItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  dangerNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: SPACING.md,
  },
});
