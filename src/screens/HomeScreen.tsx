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
import { useSecurity } from '../store/securityStore';
import { useAuth } from '../store/authStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';
import { ThreatCardNative } from '../components/native/ThreatCardNative';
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
}

const RAPID_SCAM_CHECKLIST = [
  'Did the caller create intense urgency (e.g. within 15 minutes)?',
  'Did they demand you stay on the call without talking to family?',
  'Are they asking for an OTP, UPI PIN, or bank transfer?',
  'Are they asking you to install AnyDesk or download an APK?',
];

const LIVE_INDIA_THREATS = [
  { id: '1', state: 'Delhi NCR', text: 'CBI / Mumbai Police Digital Arrest video extortion on Skype', tag: 'EXTORTION', color: '#ef4444' },
  { id: '2', state: 'Maharashtra', text: 'MSEB Electricity bill disconnection APK malware scam', tag: 'MALWARE', color: '#f97316' },
  { id: '3', state: 'Karnataka', text: 'Part-time Google Maps review rating Telegram fraud', tag: 'JOB SCAM', color: '#f59e0b' },
  { id: '4', state: 'Pan-India', text: 'Fake e-Challan payment link with banking trojan', tag: 'PHISHING', color: '#8b5cf6' },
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
}) => {
  const { t, alerts, protectionActive, toggleProtection, dailyStats } = useSecurity();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const topAlert = alerts[0];

  const [checklistModalOpen, setChecklistModalOpen] = useState(false);
  const [checkedItems, setCheckedItems] = useState<number[]>([]);
  const [activeThreatIndex, setActiveThreatIndex] = useState(0);

  const toggleChecklistItem = (index: number) => {
    if (checkedItems.includes(index)) {
      setCheckedItems(checkedItems.filter((i) => i !== index));
    } else {
      setCheckedItems([...checkedItems, index]);
    }
  };

  const isHighRiskCheck = checkedItems.length >= 2;

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Hero Security Radar Command Center */}
      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: isDark ? '#0d1527' : '#ffffff',
            borderColor: protectionActive ? colors.primary : colors.warning,
          },
        ]}
      >
        {/* Glow ambient background */}
        <View
          style={[
            styles.heroGlow,
            { backgroundColor: protectionActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)' },
          ]}
        />

        <View style={styles.heroTopRow}>
          <View style={styles.radarShieldWrapper}>
            <View
              style={[
                styles.radarOuterPulse,
                {
                  borderColor: protectionActive ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)',
                  backgroundColor: protectionActive ? 'rgba(16, 185, 129, 0.08)' : 'rgba(245, 158, 11, 0.08)',
                },
              ]}
            >
              <View
                style={[
                  styles.radarInnerCircle,
                  { backgroundColor: protectionActive ? colors.primary : colors.warning },
                ]}
              >
                <Ionicons
                  name={protectionActive ? 'shield-checkmark' : 'shield-half'}
                  size={28}
                  color="#ffffff"
                />
              </View>
            </View>
          </View>

          <View style={styles.heroStatusInfo}>
            <View style={styles.statusBadgeRow}>
              <View
                style={[
                  styles.liveIndicatorDot,
                  { backgroundColor: protectionActive ? '#10b981' : '#f59e0b' },
                ]}
              />
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: protectionActive ? colors.primaryLight : colors.warning },
                ]}
              >
                {protectionActive ? 'DEVICE PROTECTED (98%)' : 'SHIELD PAUSED'}
              </Text>
            </View>

            <Text style={[styles.heroHeading, { color: colors.text }]}>
              {protectionActive ? 'Active Cyber Defense' : 'Manual Scanner Mode'}
            </Text>

            <Text style={[styles.heroSubHeading, { color: colors.textSecondary }]}>
              {protectionActive
                ? '4 On-device AI engines analyzing SMS, Links, Calls & UPI'
                : 'Turn on real-time heuristics to auto-intercept extortion'}
            </Text>
          </View>

          <Switch
            value={protectionActive}
            onValueChange={toggleProtection}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        {/* Live Protection Stats Strip */}
        <View
          style={[
            styles.metricsStrip,
            {
              backgroundColor: isDark ? 'rgba(30, 41, 59, 0.6)' : 'rgba(241, 245, 249, 0.8)',
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.metricCol}>
            <Text style={[styles.metricNumber, { color: colors.text }]}>
              {dailyStats.messagesAnalyzed}
            </Text>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Scans Today</Text>
          </View>

          <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

          <View style={styles.metricCol}>
            <Text style={[styles.metricNumber, { color: colors.danger }]}>
              {dailyStats.threatsBlocked}
            </Text>
            <Text style={[styles.metricLabel, { color: colors.dangerText }]}>Threats Blocked</Text>
          </View>

          <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

          <View style={styles.metricCol}>
            <Text style={[styles.metricNumber, { color: colors.accentBlue }]}>
              {dailyStats.linksInspected}
            </Text>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>URLs Cleaned</Text>
          </View>

          <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

          <TouchableOpacity
            onPress={() => onOpenScanType('TEXT')}
            activeOpacity={0.7}
            style={[styles.quickScanBtn, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="scan" size={14} color="#ffffff" />
            <Text style={styles.quickScanBtnText}>Scan Now</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. Live India Threat Ticker */}
      <View
        style={[
          styles.tickerCard,
          {
            backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : 'rgba(239, 68, 68, 0.05)',
            borderColor: isDark ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.15)',
          },
        ]}
      >
        <View style={styles.tickerHeader}>
          <View style={styles.tickerBadge}>
            <View style={styles.blinkingRedDot} />
            <Text style={styles.tickerBadgeText}>LIVE THREAT RADAR</Text>
          </View>
          <Text style={[styles.tickerStateText, { color: colors.textSecondary }]}>
            {LIVE_INDIA_THREATS[activeThreatIndex].state}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => {
            setActiveThreatIndex((prev) => (prev + 1) % LIVE_INDIA_THREATS.length);
          }}
          activeOpacity={0.8}
          style={styles.tickerContent}
        >
          <Ionicons name="warning-outline" size={16} color={colors.danger} style={{ marginRight: 6 }} />
          <Text style={[styles.tickerText, { color: colors.text }]} numberOfLines={1}>
            {LIVE_INDIA_THREATS[activeThreatIndex].text}
          </Text>
          <Ionicons name="arrow-forward-circle-outline" size={16} color={colors.danger} />
        </TouchableOpacity>
      </View>

      {/* 3. Emergency SOS 1-Tap Banner */}
      <TouchableOpacity
        onPress={onOpenSOS}
        activeOpacity={0.85}
        style={[styles.sosHeroBanner, { backgroundColor: colors.danger }]}
      >
        <View style={styles.sosBannerLeft}>
          <View style={styles.sosBannerIcon}>
            <Ionicons name="warning" size={24} color="#ffffff" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.sosTitleRow}>
              <Text style={styles.sosTitleMain}>{t.emergencyButton || 'EMERGENCY SOS HUB'}</Text>
              <View style={styles.sosPauseBadge}>
                <Text style={styles.sosPauseBadgeText}>1-TAP PAUSE</Text>
              </View>
            </View>
            <Text style={styles.sosBannerDesc}>
              Under extortion call or digital arrest? Tap to freeze accounts & dial 1930
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#ffffff" />
      </TouchableOpacity>

      {/* 4. Multimodal Scanner Engines Grid */}
      <View style={styles.sectionTitleRow}>
        <Text style={[styles.sectionTitleText, { color: colors.textSecondary }]}>
          AI SCANNER ENGINES
        </Text>
        <Text style={[styles.sectionSubtitleText, { color: colors.textMuted }]}>
          Indian Dialects & Fraud DB
        </Text>
      </View>

      <View style={styles.scannersGrid}>
        {/* SMS / WhatsApp Scanner */}
        <TouchableOpacity
          onPress={() => onOpenScanType('TEXT')}
          activeOpacity={0.75}
          style={[styles.scannerTile, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={[styles.scannerIconBox, { backgroundColor: colors.primaryMuted }]}>
            <Ionicons name="chatbox-ellipses" size={20} color={colors.primaryLight} />
          </View>
          <Text style={[styles.scannerTileTitle, { color: colors.text }]}>SMS & WhatsApp</Text>
          <Text style={[styles.scannerTileDesc, { color: colors.textMuted }]}>
            Hinglish scam NLP & OTP urgency cues
          </Text>
          <View style={styles.scannerTileArrow}>
            <Ionicons name="arrow-forward" size={12} color={colors.primaryLight} />
          </View>
        </TouchableOpacity>

        {/* Phishing Link Inspector */}
        <TouchableOpacity
          onPress={() => onOpenScanType('LINK')}
          activeOpacity={0.75}
          style={[styles.scannerTile, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={[styles.scannerIconBox, { backgroundColor: 'rgba(249, 115, 22, 0.15)' }]}>
            <Ionicons name="link" size={20} color="#f97316" />
          </View>
          <Text style={[styles.scannerTileTitle, { color: colors.text }]}>Phishing Links</Text>
          <Text style={[styles.scannerTileDesc, { color: colors.textMuted }]}>
            Homograph URL & fake banking portals
          </Text>
          <View style={styles.scannerTileArrow}>
            <Ionicons name="arrow-forward" size={12} color="#f97316" />
          </View>
        </TouchableOpacity>

        {/* Screenshot OCR Extractor */}
        <TouchableOpacity
          onPress={() => onOpenScanType('SCREENSHOT')}
          activeOpacity={0.75}
          style={[styles.scannerTile, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={[styles.scannerIconBox, { backgroundColor: 'rgba(139, 92, 246, 0.15)' }]}>
            <Ionicons name="image" size={20} color={colors.accentPurple} />
          </View>
          <Text style={[styles.scannerTileTitle, { color: colors.text }]}>Screenshot OCR</Text>
          <Text style={[styles.scannerTileDesc, { color: colors.textMuted }]}>
            Fake arrest warrants & job offer chats
          </Text>
          <View style={styles.scannerTileArrow}>
            <Ionicons name="arrow-forward" size={12} color={colors.accentPurple} />
          </View>
        </TouchableOpacity>

        {/* Call Guard Audio Analyzer */}
        <TouchableOpacity
          onPress={() => onOpenScanType('CALL_GUARD')}
          activeOpacity={0.75}
          style={[styles.scannerTile, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={[styles.scannerIconBox, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
            <Ionicons name="mic" size={20} color={colors.danger} />
          </View>
          <Text style={[styles.scannerTileTitle, { color: colors.text }]}>Call Audio Guard</Text>
          <Text style={[styles.scannerTileDesc, { color: colors.textMuted }]}>
            Voice extortion & speech-to-text NLP
          </Text>
          <View style={styles.scannerTileArrow}>
            <Ionicons name="arrow-forward" size={12} color={colors.danger} />
          </View>
        </TouchableOpacity>
      </View>

      {/* 5. Suspicious Call Checklist Widget */}
      <TouchableOpacity
        onPress={() => {
          setCheckedItems([]);
          setChecklistModalOpen(true);
        }}
        activeOpacity={0.8}
        style={[styles.checklistCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        <View style={styles.checklistLeft}>
          <View style={[styles.checkIconBox, { backgroundColor: colors.surface }]}>
            <Ionicons name="shield-half-outline" size={22} color={colors.primaryLight} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.checklistTitle, { color: colors.text }]}>
                Extortion Call Rapid Diagnostic
              </Text>
              <View style={[styles.miniBadge, { backgroundColor: colors.primaryMuted }]}>
                <Text style={[styles.miniBadgeText, { color: colors.primaryLight }]}>4 Qs</Text>
              </View>
            </View>
            <Text style={[styles.checklistDesc, { color: colors.textMuted }]}>
              Instantly identify if an incoming police/courier call is a scam
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>

      {/* 6. Quick Security Hub Strip */}
      <View style={styles.hubStrip}>
        {onOpenVault && (
          <TouchableOpacity
            onPress={onOpenVault}
            activeOpacity={0.7}
            style={[styles.hubTile, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="lock-closed" size={18} color={colors.primaryLight} />
            <Text style={[styles.hubTileText, { color: colors.text }]}>Evidence Vault</Text>
          </TouchableOpacity>
        )}

        {onOpenFamily && (
          <TouchableOpacity
            onPress={onOpenFamily}
            activeOpacity={0.7}
            style={[styles.hubTile, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="people" size={18} color={colors.accentBlue} />
            <Text style={[styles.hubTileText, { color: colors.text }]}>Family Circle</Text>
          </TouchableOpacity>
        )}

        {onOpenAssistant && (
          <TouchableOpacity
            onPress={onOpenAssistant}
            activeOpacity={0.7}
            style={[styles.hubTile, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="sparkles" size={18} color={colors.accentPurple} />
            <Text style={[styles.hubTileText, { color: colors.text }]}>AI Copilot</Text>
          </TouchableOpacity>
        )}

        {onOpenHistory && (
          <TouchableOpacity
            onPress={onOpenHistory}
            activeOpacity={0.7}
            style={[styles.hubTile, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="time" size={18} color={colors.accentAmber} />
            <Text style={[styles.hubTileText, { color: colors.text }]}>Scan History</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* 7. Recent Intercepted Threat */}
      {topAlert && (
        <View style={{ marginTop: SPACING.md }}>
          <View style={styles.sectionTitleRow}>
            <Text style={[styles.sectionTitleText, { color: colors.textSecondary }]}>
              RECENT INTERCEPTED THREAT
            </Text>
            <Text style={[styles.sectionSubtitleText, { color: colors.danger }]}>
              {topAlert.category}
            </Text>
          </View>
          <ThreatCardNative alert={topAlert} onViewAnalysis={onViewAlertDetails} />
        </View>
      )}

      {/* 8. Daily Cyber Defense Tip */}
      <View
        style={[
          styles.tipCard,
          {
            backgroundColor: isDark ? 'rgba(5, 150, 105, 0.12)' : 'rgba(5, 150, 105, 0.08)',
            borderColor: isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(5, 150, 105, 0.2)',
          },
        ]}
      >
        <View style={styles.tipHeader}>
          <Ionicons name="bulb-outline" size={18} color={colors.primaryLight} style={{ marginRight: 6 }} />
          <Text style={[styles.tipHeading, { color: colors.primaryLight }]}>
            {t.safetyTipTitle || 'Cyber Defense Golden Rule'}
          </Text>
        </View>
        <Text style={[styles.tipText, { color: colors.text }]}>
          {t.safetyTipText ||
            'Indian law enforcement agencies NEVER issue arrest warrants, demand video calls, or ask for financial settlements over WhatsApp, Skype, or Telegram.'}
        </Text>
      </View>

      {/* Diagnostic Checklist Modal */}
      <Modal visible={checklistModalOpen} transparent animationType="fade">
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconBox, { backgroundColor: colors.surface }]}>
                <Ionicons name="shield-outline" size={20} color={colors.primaryLight} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Rapid Scam Checker</Text>
                <Text style={[styles.modalSubtitle, { color: colors.textMuted }]}>
                  Check all that apply to your current call
                </Text>
              </View>
              <TouchableOpacity onPress={() => setChecklistModalOpen(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: SPACING.sm, marginVertical: SPACING.md }}>
              {RAPID_SCAM_CHECKLIST.map((question, i) => {
                const isChecked = checkedItems.includes(i);
                return (
                  <TouchableOpacity
                    key={i}
                    onPress={() => toggleChecklistItem(i)}
                    activeOpacity={0.7}
                    style={[
                      styles.modalCheckItem,
                      {
                        backgroundColor: isChecked ? colors.dangerSurface : colors.surface,
                        borderColor: isChecked ? colors.danger : colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        {
                          backgroundColor: isChecked ? colors.danger : 'transparent',
                          borderColor: isChecked ? colors.danger : colors.borderStrong,
                        },
                      ]}
                    >
                      {isChecked && <Ionicons name="checkmark" size={12} color="#ffffff" />}
                    </View>
                    <Text style={[styles.checkItemText, { color: colors.text }]}>
                      {question}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {isHighRiskCheck ? (
              <View style={[styles.dangerAlertBox, { backgroundColor: colors.dangerSurface, borderColor: colors.danger }]}>
                <Ionicons name="alert-circle" size={20} color={colors.danger} style={{ marginRight: SPACING.xs }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.dangerAlertTitle, { color: colors.danger }]}>
                    🛑 HIGH RISK — EXTORTION DETECTED
                  </Text>
                  <Text style={[styles.dangerAlertDesc, { color: colors.dangerText }]}>
                    Hang up immediately. No legitimate official conducts trials or demands money over phone calls.
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={[styles.checkerHintText, { color: colors.textMuted }]}>
                Select the signs you are experiencing to verify legitimacy
              </Text>
            )}

            <TouchableOpacity
              onPress={() => {
                setChecklistModalOpen(false);
                if (isHighRiskCheck) onOpenSOS();
              }}
              style={[
                styles.modalDoneBtn,
                { backgroundColor: isHighRiskCheck ? colors.danger : colors.primary },
              ]}
            >
              <Text style={styles.modalDoneBtnText}>
                {isHighRiskCheck ? 'Open Emergency SOS Hub' : 'Close Checker'}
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
    paddingBottom: 90,
  },
  heroCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1.5,
    marginVertical: SPACING.xs,
    position: 'relative',
    overflow: 'hidden',
    elevation: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  heroGlow: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  radarShieldWrapper: {
    marginRight: 12,
  },
  radarOuterPulse: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radarInnerCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroStatusInfo: {
    flex: 1,
    paddingRight: 6,
  },
  statusBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  liveIndicatorDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  heroHeading: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  heroSubHeading: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADIUS.lg,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  metricCol: {
    alignItems: 'center',
  },
  metricNumber: {
    fontSize: 14,
    fontWeight: '900',
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '600',
    marginTop: 1,
  },
  metricDivider: {
    width: 1,
    height: 22,
  },
  quickScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
  },
  quickScanBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  tickerCard: {
    borderRadius: RADIUS.lg,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    marginVertical: 4,
  },
  tickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  tickerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  blinkingRedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#ef4444',
  },
  tickerBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#ef4444',
    letterSpacing: 0.6,
  },
  tickerStateText: {
    fontSize: 10,
    fontWeight: '700',
  },
  tickerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tickerText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  sosHeroBanner: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 6,
    elevation: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  sosBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: SPACING.xs,
  },
  sosBannerIcon: {
    width: 42,
    height: 42,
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
    letterSpacing: 0.5,
  },
  sosPauseBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  sosPauseBadgeText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  sosBannerDesc: {
    color: '#fee2e2',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 14,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: SPACING.md,
    marginBottom: 6,
  },
  sectionTitleText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sectionSubtitleText: {
    fontSize: 10,
    fontWeight: '600',
  },
  scannersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  scannerTile: {
    width: '48.5%',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    position: 'relative',
  },
  scannerIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  scannerTileTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  scannerTileDesc: {
    fontSize: 10,
    marginTop: 2,
    lineHeight: 13,
  },
  scannerTileArrow: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  checklistCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    marginTop: 8,
  },
  checklistLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  checkIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checklistTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  miniBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  miniBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  checklistDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  hubStrip: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  hubTile: {
    flex: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    gap: 4,
  },
  hubTileText: {
    fontSize: 9,
    fontWeight: '700',
  },
  tipCard: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginTop: SPACING.md,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tipHeading: {
    fontSize: 12,
    fontWeight: '800',
  },
  tipText: {
    fontSize: 11,
    marginTop: 4,
    lineHeight: 16,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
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
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkItemText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
    lineHeight: 16,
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
    letterSpacing: 0.4,
  },
  dangerAlertDesc: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  checkerHintText: {
    fontSize: 11,
    textAlign: 'center',
    marginVertical: 4,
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
});
