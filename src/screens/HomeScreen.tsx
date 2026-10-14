import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Switch,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSecurity } from '../store/securityStore';
import { useAuth } from '../store/authStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';
import { ScanType, SecurityAlert } from '../types/security';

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
  'Did the caller create intense urgency (e.g. within 15 minutes)?',
  'Did they demand you stay on the call without talking to family?',
  'Are they asking for an OTP, UPI PIN, or bank transfer for "verification"?',
  'Are they asking you to install AnyDesk, QuickSupport, or an APK?',
];

const SAFETY_TIPS = [
  'Police and CBI never conduct "Digital Arrest" over WhatsApp or Skype video calls.',
  'You never need to enter your UPI PIN to receive money on GPay, PhonePe, or Paytm.',
  'Power discoms never send disconnection SMS with personal 10-digit mobile numbers.',
  'Never install remote access apps (AnyDesk, TeamViewer) on instructions from unknown callers.',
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
  const { t, alerts, protectionActive, toggleProtection, dailyStats } = useSecurity();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();

  const [checklistModalOpen, setChecklistModalOpen] = useState(false);
  const [checkedItems, setCheckedItems] = useState<number[]>([]);
  const [activeTipIndex, setActiveTipIndex] = useState(0);

  const toggleChecklistItem = (index: number) => {
    if (checkedItems.includes(index)) {
      setCheckedItems(checkedItems.filter((i) => i !== index));
    } else {
      setCheckedItems([...checkedItems, index]);
    }
  };

  const isHighRiskCheck = checkedItems.length >= 2;
  const recentAlert = alerts.find(a => a.riskLevel === 'HIGH' || a.riskLevel === 'SUSPICIOUS') || alerts[0];

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingBottom: Math.max(insets.bottom, 16) + 95,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* ── 1. Primary Protection Status Card ── */}
      <View
        style={[
          styles.primaryCard,
          {
            backgroundColor: isDark ? '#0b1326' : '#ffffff',
            borderColor: protectionActive ? colors.primary : colors.warning,
          },
        ]}
      >
        <View style={styles.primaryTopRow}>
          <View style={styles.shieldWrapper}>
            <View
              style={[
                styles.shieldOuterGlow,
                {
                  backgroundColor: protectionActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                  borderColor: protectionActive ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)',
                },
              ]}
            >
              <View
                style={[
                  styles.shieldInner,
                  { backgroundColor: protectionActive ? colors.primary : colors.warning },
                ]}
              >
                <Ionicons
                  name={protectionActive ? 'shield-checkmark' : 'shield-half'}
                  size={26}
                  color="#ffffff"
                />
              </View>
            </View>
          </View>

          <View style={styles.primaryTextCol}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: protectionActive ? '#10b981' : '#f59e0b' },
                ]}
              />
              <Text
                style={[
                  styles.badgeText,
                  { color: protectionActive ? colors.primaryLight : colors.warning },
                ]}
              >
                {protectionActive ? 'SHIELD ACTIVE' : 'PROTECTION PAUSED'}
              </Text>
            </View>

            <Text style={[styles.primaryHeading, { color: colors.text }]}>
              {protectionActive ? 'Your Protection is Active' : 'Protection is Paused'}
            </Text>

            <Text style={[styles.primarySubHeading, { color: colors.textSecondary }]}>
              Suraksha AI is ready to check suspicious messages, links, calls and images.
            </Text>
          </View>

          <Switch
            value={protectionActive}
            onValueChange={toggleProtection}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        {/* Primary Action Button */}
        <TouchableOpacity
          onPress={() => onOpenScanType('TEXT')}
          activeOpacity={0.85}
          style={[styles.primaryActionBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="share-social" size={18} color="#ffffff" />
          <Text style={styles.primaryActionBtnText}>Share &amp; Scan with AI</Text>
          <Ionicons name="arrow-forward" size={16} color="#ffffff" style={{ marginLeft: 4 }} />
        </TouchableOpacity>
      </View>

      {/* ── 2. Emergency SOS Banner ── */}
      <TouchableOpacity
        onPress={onOpenSOS}
        activeOpacity={0.85}
        style={[styles.sosBanner, { backgroundColor: colors.danger }]}
      >
        <View style={styles.sosBannerLeft}>
          <View style={styles.sosIconBox}>
            <Ionicons name="warning" size={22} color="#ffffff" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.sosTitleRow}>
              <Text style={styles.sosTitleMain}>Emergency SOS</Text>
              <View style={styles.sosPill}>
                <Text style={styles.sosPillText}>1-TAP HELP</Text>
              </View>
            </View>
            <Text style={styles.sosBannerDesc}>
              Under extortion call or digital arrest? Tap to dial 1930 &amp; get help.
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#ffffff" />
      </TouchableOpacity>

      {/* ── 2.5 Real Telemetry Dashboard Stats ── */}
      <View style={[styles.statsBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.statCol}>
          <Text style={[styles.statNumber, { color: dailyStats.threatsBlocked > 0 ? colors.danger : colors.textMuted }]}>
            {dailyStats.threatsBlocked}
          </Text>
          <Text style={[styles.statLabelText, { color: colors.textMuted }]}>Threats Blocked</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
        <View style={styles.statCol}>
          <Text style={[styles.statNumber, { color: colors.text }]}>{dailyStats.messagesAnalyzed}</Text>
          <Text style={[styles.statLabelText, { color: colors.textMuted }]}>Scans Today</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
        <View style={styles.statCol}>
          <Text style={[styles.statNumber, { color: colors.primaryLight }]}>{dailyStats.evidenceSaved}</Text>
          <Text style={[styles.statLabelText, { color: colors.textMuted }]}>Saved Vault</Text>
        </View>
      </View>

      {/* ── 2.6 RECENT THREATS (PART 43 SPECIFICATION) ── */}
      <View style={styles.sectionHeaderRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="shield-half" size={16} color={alerts.length > 0 ? colors.danger : colors.textSecondary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Threats</Text>
        </View>
        <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
          {alerts.length > 0 ? `${alerts.length} Detected` : 'All Clear'}
        </Text>
      </View>

      {alerts.length > 0 ? (
        <View style={{ gap: 8, marginBottom: SPACING.sm }}>
          {alerts.slice(0, 3).map((item) => (
            <TouchableOpacity
              key={item.id}
              onPress={() => onViewAlertDetails(item)}
              activeOpacity={0.8}
              style={[
                styles.recentThreatCard,
                {
                  backgroundColor: item.riskLevel === 'CRITICAL' || item.riskLevel === 'HIGH' ? (isDark ? '#1a0b0e' : '#fff5f5') : colors.card,
                  borderColor: item.riskLevel === 'CRITICAL' || item.riskLevel === 'HIGH' ? colors.danger : colors.border,
                },
              ]}
            >
              <View style={styles.recentThreatTop}>
                <View style={[styles.recentThreatIcon, { backgroundColor: 'rgba(239,68,68,0.15)' }]}>
                  <Ionicons
                    name={
                      item.title.toLowerCase().includes('telegram')
                        ? 'paper-plane'
                        : item.title.toLowerCase().includes('sms')
                        ? 'mail'
                        : 'logo-whatsapp'
                    }
                    size={16}
                    color={item.title.toLowerCase().includes('telegram') ? '#2CA5E0' : '#25D366'}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={[styles.recentThreatSource, { color: colors.text }]}>
                      {item.title.split('—')[0]?.trim() || 'WhatsApp'}
                    </Text>
                    <View style={[styles.riskSmallTag, { backgroundColor: item.riskLevel === 'CRITICAL' || item.riskLevel === 'HIGH' ? colors.danger : colors.warning }]}>
                      <Text style={styles.riskSmallTagText}>{item.riskLevel} RISK</Text>
                    </View>
                  </View>
                  <Text style={[styles.recentThreatCategory, { color: item.riskLevel === 'CRITICAL' || item.riskLevel === 'HIGH' ? colors.danger : colors.textSecondary }]}>
                    {item.category || 'Suspicious Message'}
                  </Text>
                </View>
              </View>

              <Text style={[styles.recentThreatPreview, { color: colors.textSecondary }]} numberOfLines={2}>
                "{item.summary || (item as any).inputContent || 'Threat intercepted by background monitor.'}"
              </Text>

              <View style={[styles.recentThreatFooter, { borderTopColor: colors.border }]}>
                <Text style={[styles.recentThreatTime, { color: colors.textMuted }]}>{item.timestamp}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  <Text style={[styles.viewDetailsText, { color: colors.primaryLight }]}>View Dossier</Text>
                  <Ionicons name="chevron-forward" size={12} color={colors.primaryLight} />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <View style={[styles.emptyThreatBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="shield-checkmark" size={32} color={colors.success} style={{ opacity: 0.8 }} />
          <Text style={[styles.emptyThreatTitle, { color: colors.text }]}>No suspicious activity detected yet</Text>
          <Text style={[styles.emptyThreatSub, { color: colors.textMuted }]}>
            Background protection is active. Suspicious messages will appear here.
          </Text>
        </View>
      )}

      {/* ── 3. Detection Flow Cards ── */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>How to Protect Yourself</Text>
        <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>Two Simple Ways</Text>
      </View>

      <View style={styles.scannerGrid}>
        {/* Card 1: Auto Protection */}
        <TouchableOpacity
          onPress={() => onOpenAutoProtection?.()}
          activeOpacity={0.75}
          style={[
            styles.scannerCard,
            {
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              borderColor: colors.border,
            },
          ]}
        >
          <View style={[styles.scannerIconWrap, { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
            <Ionicons name="shield-checkmark" size={20} color="#10b981" />
          </View>
          <Text style={[styles.scannerTitle, { color: colors.text }]}>Auto Protection</Text>
          <Text style={[styles.scannerDesc, { color: colors.textSecondary }]}>
            Suraksha AI monitors WhatsApp, Telegram &amp; SMS in the background
          </Text>
          <Ionicons name="arrow-forward" size={14} color="#10b981" style={styles.cardArrow} />
        </TouchableOpacity>

        {/* Card 2: Share to Scan */}
        <TouchableOpacity
          onPress={() => onOpenScanType('TEXT')}
          activeOpacity={0.75}
          style={[
            styles.scannerCard,
            {
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              borderColor: colors.border,
            },
          ]}
        >
          <View style={[styles.scannerIconWrap, { backgroundColor: 'rgba(79, 70, 229, 0.12)' }]}>
            <Ionicons name="share-social" size={20} color="#4f46e5" />
          </View>
          <Text style={[styles.scannerTitle, { color: colors.text }]}>Share to Scan</Text>
          <Text style={[styles.scannerDesc, { color: colors.textSecondary }]}>
            Share any message, link, image or audio from another app
          </Text>
          <Ionicons name="arrow-forward" size={14} color="#4f46e5" style={styles.cardArrow} />
        </TouchableOpacity>

        {/* Card 3: Image Scan */}
        <TouchableOpacity
          onPress={() => onOpenScanType('SCREENSHOT')}
          activeOpacity={0.75}
          style={[
            styles.scannerCard,
            {
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              borderColor: colors.border,
            },
          ]}
        >
          <View style={[styles.scannerIconWrap, { backgroundColor: 'rgba(168, 85, 247, 0.12)' }]}>
            <Ionicons name="image" size={20} color="#a855f7" />
          </View>
          <Text style={[styles.scannerTitle, { color: colors.text }]}>Scan Screenshot</Text>
          <Text style={[styles.scannerDesc, { color: colors.textSecondary }]}>
            Pick a screenshot or photo to analyze for scam content
          </Text>
          <Ionicons name="arrow-forward" size={14} color="#a855f7" style={styles.cardArrow} />
        </TouchableOpacity>

        {/* Card 4: Audio Analysis */}
        <TouchableOpacity
          onPress={() => onOpenScanType('CALL_GUARD')}
          activeOpacity={0.75}
          style={[
            styles.scannerCard,
            {
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              borderColor: colors.border,
            },
          ]}
        >
          <View style={[styles.scannerIconWrap, { backgroundColor: 'rgba(244, 63, 94, 0.12)' }]}>
            <Ionicons name="mic" size={20} color="#f43f5e" />
          </View>
          <Text style={[styles.scannerTitle, { color: colors.text }]}>Audio Analysis</Text>
          <Text style={[styles.scannerDesc, { color: colors.textSecondary }]}>
            Share a call recording to detect extortion or scam patterns
          </Text>
          <Ionicons name="arrow-forward" size={14} color="#f43f5e" style={styles.cardArrow} />
        </TouchableOpacity>
      </View>


      {/* ── 4. Scam Call Check Feature ── */}
      <TouchableOpacity
        onPress={() => setChecklistModalOpen(true)}
        activeOpacity={0.8}
        style={[
          styles.scamCallCard,
          {
            backgroundColor: isDark ? '#0f172a' : '#ffffff',
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.scamCallLeft}>
          <View style={[styles.scamCallIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
            <Ionicons name="shield-checkmark" size={20} color="#10b981" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.scamCallTitle, { color: colors.text }]}>Scam Call Check</Text>
              <View style={[styles.pillTag, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                <Text style={[styles.pillTagText, { color: '#10b981' }]}>Quick Help</Text>
              </View>
            </View>
            <Text style={[styles.scamCallDesc, { color: colors.textSecondary }]}>
              Check if a police, CBI, bank or digital arrest call may be a scam.
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>

      {/* ── 5. Quick Tools Hub ── */}
      <View style={styles.hubRow}>
        <TouchableOpacity
          onPress={onOpenVault}
          style={[styles.hubButton, { backgroundColor: isDark ? '#0f172a' : '#ffffff', borderColor: colors.border }]}
        >
          <Ionicons name="lock-closed" size={16} color="#10b981" />
          <Text style={[styles.hubButtonText, { color: colors.text }]}>Vault</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onOpenFamily}
          style={[styles.hubButton, { backgroundColor: isDark ? '#0f172a' : '#ffffff', borderColor: colors.border }]}
        >
          <Ionicons name="people" size={16} color="#38bdf8" />
          <Text style={[styles.hubButtonText, { color: colors.text }]}>Family</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onOpenAssistant}
          style={[styles.hubButton, { backgroundColor: isDark ? '#0f172a' : '#ffffff', borderColor: colors.border }]}
        >
          <Ionicons name="sparkles" size={16} color="#a855f7" />
          <Text style={[styles.hubButtonText, { color: colors.text }]}>AI Chat</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onOpenHistory}
          style={[styles.hubButton, { backgroundColor: isDark ? '#0f172a' : '#ffffff', borderColor: colors.border }]}
        >
          <Ionicons name="time" size={16} color="#f59e0b" />
          <Text style={[styles.hubButtonText, { color: colors.text }]}>History</Text>
        </TouchableOpacity>
      </View>

      {/* ── 6. Safety Advice Card ── */}
      <View
        style={[
          styles.tipCard,
          {
            backgroundColor: isDark ? '#0b1326' : '#ffffff',
            borderColor: colors.border,
          },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <Ionicons name="bulb-outline" size={16} color="#f59e0b" />
          <Text style={[styles.tipHeading, { color: colors.text }]}>Safety Tip</Text>
        </View>
        <Text style={[styles.tipText, { color: colors.textSecondary }]}>
          {SAFETY_TIPS[activeTipIndex]}
        </Text>
      </View>

      {/* ── Scam Call Checklist Modal ── */}
      <Modal visible={checklistModalOpen} transparent animationType="slide">
        <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.75)' }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconBox, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
                <Ionicons name="warning" size={22} color="#ef4444" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Scam Call Check</Text>
                <Text style={[styles.modalSubtitle, { color: colors.textMuted }]}>
                  Select what the caller asked or said:
                </Text>
              </View>
              <TouchableOpacity onPress={() => setChecklistModalOpen(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8, marginVertical: SPACING.md }}>
              {RAPID_SCAM_CHECKLIST.map((text, idx) => {
                const checked = checkedItems.includes(idx);
                return (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => toggleChecklistItem(idx)}
                    activeOpacity={0.7}
                    style={[
                      styles.modalCheckItem,
                      {
                        backgroundColor: checked ? 'rgba(239, 68, 68, 0.1)' : colors.surface,
                        borderColor: checked ? '#ef4444' : colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        {
                          borderColor: checked ? '#ef4444' : colors.textMuted,
                          backgroundColor: checked ? '#ef4444' : 'transparent',
                        },
                      ]}
                    >
                      {checked && <Ionicons name="checkmark" size={14} color="#ffffff" />}
                    </View>
                    <Text style={[styles.checkItemText, { color: colors.text }]}>{text}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {isHighRiskCheck ? (
              <View style={[styles.dangerAlertBox, { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: '#ef4444' }]}>
                <Ionicons name="alert-circle" size={20} color="#ef4444" style={{ marginRight: 8, marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.dangerAlertTitle, { color: '#ef4444' }]}>HIGH SCAM RISK DETECTED</Text>
                  <Text style={[styles.dangerAlertDesc, { color: colors.text }]}>
                    Hang up immediately. Police/CBI never arrest people over video calls or ask for money verification.
                  </Text>
                </View>
              </View>
            ) : null}

            <TouchableOpacity
              onPress={() => {
                setChecklistModalOpen(false);
                if (isHighRiskCheck) onOpenSOS();
              }}
              style={[styles.modalDoneBtn, { backgroundColor: isHighRiskCheck ? '#ef4444' : colors.primary }]}
            >
              <Text style={styles.modalDoneBtnText}>
                {isHighRiskCheck ? 'Open Emergency SOS (1930)' : 'Done'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
  },
  primaryCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1.5,
    marginVertical: SPACING.xs,
  },
  primaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  shieldWrapper: {
    marginRight: 12,
  },
  shieldOuterGlow: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shieldInner: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryTextCol: {
    flex: 1,
    paddingRight: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  primaryHeading: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  primarySubHeading: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: RADIUS.lg,
    gap: 6,
  },
  primaryActionBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  sosBanner: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 6,
  },
  sosBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: SPACING.xs,
  },
  sosIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  sosTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sosTitleMain: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  sosPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  sosPillText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
  },
  sosBannerDesc: {
    color: '#fee2e2',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: SPACING.md,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  sectionSubtitle: {
    fontSize: 11,
    fontWeight: '600',
  },
  scannerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  scannerCard: {
    width: '48.5%',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    position: 'relative',
  },
  scannerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  scannerTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  scannerDesc: {
    fontSize: 10,
    marginTop: 3,
    lineHeight: 13,
  },
  cardArrow: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  scamCallCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    marginTop: 8,
  },
  scamCallLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  scamCallIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scamCallTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  pillTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  pillTagText: {
    fontSize: 9,
    fontWeight: '800',
  },
  scamCallDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  hubRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  hubButton: {
    flex: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    gap: 3,
  },
  hubButtonText: {
    fontSize: 10,
    fontWeight: '700',
  },
  tipCard: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginTop: 8,
  },
  tipHeading: {
    fontSize: 12,
    fontWeight: '800',
  },
  tipText: {
    fontSize: 11,
    lineHeight: 15,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  modalSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  modalCheckItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: 10,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkItemText: {
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
    lineHeight: 15,
  },
  dangerAlertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginVertical: 4,
  },
  dangerAlertTitle: {
    fontSize: 11,
    fontWeight: '900',
  },
  dangerAlertDesc: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  modalDoneBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    marginTop: SPACING.sm,
  },
  modalDoneBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 10,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    marginVertical: SPACING.xs,
  },
  statCol: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '900',
  },
  statLabelText: {
    fontSize: 9,
    fontWeight: '700',
    marginTop: 1,
  },
  statDivider: {
    width: 1,
    height: 24,
  },
  recentThreatCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1.5,
  },
  recentThreatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  recentThreatIcon: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recentThreatSource: {
    fontSize: 13,
    fontWeight: '800',
  },
  riskSmallTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  riskSmallTagText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
  },
  recentThreatCategory: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 1,
  },
  recentThreatPreview: {
    fontSize: 12,
    lineHeight: 16,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  recentThreatFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  recentThreatTime: {
    fontSize: 10,
    fontWeight: '600',
  },
  viewDetailsText: {
    fontSize: 11,
    fontWeight: '800',
  },
  emptyThreatBox: {
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginBottom: SPACING.sm,
  },
  emptyThreatTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 4,
  },
  emptyThreatSub: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 15,
  },
});
