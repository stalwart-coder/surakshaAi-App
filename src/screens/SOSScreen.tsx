import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
  Share,
  TextInput,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useSecurity } from '../store/securityStore';
import { RADIUS, SPACING } from '../theme/tokens';
import {
  prepareComplaintDraftApi,
  confirmComplaintPortalApi,
  cancelComplaintDraftApi,
  withdrawComplaintApi,
} from '../services/api/apiClient';
import { confirmAction, showAlert } from '../utils/alerts';

const INCIDENT_CATEGORIES = [
  'Financial / Bank Fraud',
  'UPI / QR Fraud',
  'Digital Arrest / Suspicious Call',
  'Phishing Link',
  'Account / Social Media Takeover',
  'Identity Theft',
  'Online Shopping Fraud',
  'Malicious APK / Malware',
  'Investment / Job Fraud',
  'Other Cybercrime',
];

const BANK_FREEZE_DIRECTORY = [
  { bank: 'State Bank of India (SBI)', dial: '1800111109', sms: 'BLOCK XXXX to 567676', code: 'SBI' },
  { bank: 'HDFC Bank', dial: '18001600', sms: 'BLOCK XXXX to 5676712', code: 'HDFC' },
  { bank: 'ICICI Bank', dial: '18001080', sms: 'BLOCK XXXX to 5676766', code: 'ICICI' },
  { bank: 'Axis Bank', dial: '18604195555', sms: 'BLOCK XXXX to 5676782', code: 'AXIS' },
  { bank: 'Punjab National Bank (PNB)', dial: '18001802222', sms: 'BLOCK XXXX to 5607040', code: 'PNB' },
  { bank: 'PhonePe Fraud Support', dial: '080-68727374', sms: 'In-app help ticket', code: 'PHONEPE' },
  { bank: 'Paytm Payment Security', dial: '0120-4456456', sms: 'In-app security lock', code: 'PAYTM' },
  { bank: 'Google Pay UPI Support', dial: '1800-419-0157', sms: 'In-app report fraud', code: 'GPAY' },
];

const SCENARIOS = [
  {
    id: 'police-arrest',
    label: 'Police / CBI Digital Arrest',
    pauseReason: 'Scammer is threatening arrest, fake court trials, or warrants over video call to force money transfer.',
    checklist: [
      'Real Indian Police / CBI NEVER conduct arrests, trials, or bail settlements over Skype or WhatsApp calls.',
      'Hang up the call immediately. You cannot be arrested virtually.',
      'Do NOT transfer any "safe security clearance deposit" or court penalty.',
      'Report the caller on the National Cyber Fraud Helpline: 1930.',
    ],
    helpline: '1930',
  },
  {
    id: 'family-emergency',
    label: 'Family Emergency Call',
    pauseReason: 'Scammer claims your son/daughter is arrested or critically injured in hospital.',
    checklist: [
      'Call your family member directly on their known saved phone number.',
      'If unreachable, call their roommate, college hostel, friend, or office colleague.',
      'Never send instant UPI transfers or doctor fees under emotional panic.',
      'Remember: Scammers frequently use fake sobbing audio to create panic.',
    ],
    helpline: '112',
  },
  {
    id: 'bank-kyc',
    label: 'Bank Account / KYC Block',
    pauseReason: 'Scammer threatens that your bank account or card will be permanently blocked today.',
    checklist: [
      'Do NOT click any SMS/WhatsApp link or download any .apk file.',
      'Never share OTPs, UPI PINs, or card CVVs over the phone.',
      'Check your balance directly inside your official bank app.',
    ],
    helpline: '1930',
  },
  {
    id: 'courier-customs',
    label: 'Courier / Customs Seizure',
    pauseReason: 'Scammer claims a parcel in your name was seized with illegal drugs or passports.',
    checklist: [
      'You did not send any illegal parcel. This is a mass automated extortion script.',
      'Customs authorities never conduct financial settlements over phone calls.',
      'Disconnect immediately and block the phone number.',
    ],
    helpline: '1930',
  },
];

export const SOSScreen: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const { colors, isDark } = useTheme();
  const { t } = useSecurity();
  const [selectedScenario, setSelectedScenario] = useState(SCENARIOS[0]);
  const [checkedIndices, setCheckedIndices] = useState<number[]>([]);
  const [selectedBank, setSelectedBank] = useState<typeof BANK_FREEZE_DIRECTORY[0] | null>(null);
  const [prepCategory, setPrepCategory] = useState(INCIDENT_CATEGORIES[0]);
  const [prepDescription, setPrepDescription] = useState('');
  const [prepContact, setPrepContact] = useState('');
  const [prepUtr, setPrepUtr] = useState('');
  const [prepAmount, setPrepAmount] = useState('');
  const [activeDraft, setActiveDraft] = useState<any>(null);
  const [ackInput, setAckInput] = useState('');
  const [isPreparing, setIsPreparing] = useState(false);

  const handlePrepareComplaint = async () => {
    if (!prepDescription.trim()) {
      showAlert('Details Needed', 'Briefly describe what happened before preparing your report.');
      return;
    }
    setIsPreparing(true);
    try {
      const res = await prepareComplaintDraftApi({
        incidentCategory: prepCategory,
        description: prepDescription.trim(),
        suspectContact: prepContact.trim(),
        transactionRef: prepUtr.trim(),
        amountInr: prepAmount.trim(),
      });
      setActiveDraft(res.draft);
    } catch (e: any) {
      showAlert('Offline Report Prep', e?.message || 'Could not reach server. Share your notes directly on cybercrime.gov.in or call 1930.');
    } finally {
      setIsPreparing(false);
    }
  };

  const handleConfirmPortalSubmission = () => {
    if (!activeDraft) return;
    confirmAction(
      'Open Official Portal?',
      'Official reporting on cybercrime.gov.in requires your OTP & CAPTCHA verification. SURAKSHA AI will never submit without your confirmation.',
      async () => {
        try {
          const updated = await confirmComplaintPortalApi(activeDraft.id, ackInput.trim() || undefined);
          setActiveDraft(updated.complaint);
          Linking.openURL('https://cybercrime.gov.in/').catch(() => {});
        } catch {}
      },
      'Open cybercrime.gov.in'
    );
  };

  const handleCancelDraft = async () => {
    if (!activeDraft) return;
    try {
      const res = await cancelComplaintDraftApi(activeDraft.id);
      setActiveDraft(res.complaint);
      showAlert('Draft Cancelled', 'This draft was cancelled and was never submitted to any authority.');
    } catch {}
  };

  const handleWithdrawRequest = async () => {
    if (!activeDraft) return;
    try {
      const res = await withdrawComplaintApi(activeDraft.id, 'User requested correction or withdrawal');
      setActiveDraft(res.complaint);
      Linking.openURL('https://cybercrime.gov.in/').catch(() => {});
    } catch {}
  };

  const toggleCheck = (idx: number) => {
    if (checkedIndices.includes(idx)) {
      setCheckedIndices(checkedIndices.filter((i) => i !== idx));
    } else {
      setCheckedIndices([...checkedIndices, idx]);
    }
  };

  const dialHelpline = (num: string) => {
    Linking.openURL(`tel:${num}`).catch(() => {
      Alert.alert('Helpline Dialer', `Please dial ${num} on your phone dialer.`);
    });
  };

  const handleBroadcastFamilySOS = () => {
    const sosMessage = `EMERGENCY ALERT: I am currently on a suspicious call where the caller is claiming to be an official or demanding money. Please call me back directly to verify before acting on any request.`;
    const url = `whatsapp://send?text=${encodeURIComponent(sosMessage)}`;
    Linking.openURL(url).catch(() => {
      Share.share({ message: sosMessage }).catch(() => { });
    });
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={[styles.iconBox, { backgroundColor: colors.danger }]}>
            <Ionicons name="warning" size={22} color="#ffffff" />
          </View>
          <View>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Emergency Help</Text>
            <Text style={[styles.headerSubtitle, { color: colors.danger }]}>STOP · Verify before acting</Text>
          </View>
        </View>

        {onBack && (
          <TouchableOpacity
            onPress={onBack}
            style={[styles.closeBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={[styles.closeBtnText, { color: colors.textSecondary }]}>Close</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* 1-Tap 1930 National Cybercrime Call Button */}
      <TouchableOpacity
        onPress={() => dialHelpline('1930')}
        activeOpacity={0.85}
        style={[styles.heroCallCard, { backgroundColor: colors.danger }]}
      >
        <View style={styles.callCardLeft}>
          <View style={styles.phoneDialIcon}>
            <Ionicons name="call" size={26} color="#ffffff" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.callCardMainHeading}>{t.callHelpline}</Text>
              <View style={styles.tollFreeBadge}>
                <Text style={styles.tollFreeBadgeText}>Toll-free</Text>
              </View>
            </View>
            <Text style={styles.callCardSubtext}>
              National Cyber Crime Reporting Portal (MHA Government of India)
            </Text>
          </View>
        </View>
        <View style={styles.callActionCircle}>
          <Ionicons name="arrow-forward" size={18} color="#ffffff" />
        </View>
      </TouchableOpacity>

      {/* Official cybercrime.gov.in Portal Direct Button */}
      <TouchableOpacity
        onPress={() => Linking.openURL('https://cybercrime.gov.in/').catch(() => {})}
        activeOpacity={0.85}
        style={[styles.familyBroadcastCard, { backgroundColor: colors.card, borderColor: colors.primary }]}
      >
        <View style={[styles.broadcastIconBox, { backgroundColor: colors.primary }]}>
          <Ionicons name="globe-outline" size={20} color="#ffffff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.broadcastTitle, { color: colors.text }]}>
            Open Official Portal (cybercrime.gov.in)
          </Text>
          <Text style={[styles.broadcastDesc, { color: colors.textMuted }]}>
            Ministry of Home Affairs official reporting &amp; acknowledgement tracking
          </Text>
        </View>
        <Ionicons name="open-outline" size={16} color={colors.primary} />
      </TouchableOpacity>

      {/* 1-Tap Family Emergency Alert Broadcast */}
      <TouchableOpacity
        onPress={handleBroadcastFamilySOS}
        activeOpacity={0.8}
        style={[styles.familyBroadcastCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        <View style={[styles.broadcastIconBox, { backgroundColor: '#25D366' }]}>
          <Ionicons name="logo-whatsapp" size={20} color="#ffffff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.broadcastTitle, { color: colors.text }]}>
            Alert family on WhatsApp
          </Text>
          <Text style={[styles.broadcastDesc, { color: colors.textMuted }]}>
            Alert family group immediately that you are on a suspicious call
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </TouchableOpacity>

      {/* 1-Tap Emergency Bank Freeze Directory */}
      <View style={{ marginTop: SPACING.md }}>
        <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>
          Emergency bank &amp; UPI helplines
        </Text>
        <Text style={[styles.sectionSubHeading, { color: colors.textMuted }]}>
          If you shared an OTP or money was debited, freeze immediately:
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bankCardsRow}>
          {BANK_FREEZE_DIRECTORY.map((item) => (
            <TouchableOpacity
              key={item.code}
              onPress={() => dialHelpline(item.dial)}
              activeOpacity={0.75}
              style={[styles.bankTile, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <View style={[styles.bankIconCircle, { backgroundColor: colors.surface }]}>
                <Ionicons name="business" size={16} color={colors.primaryLight} />
              </View>
              <Text style={[styles.bankTileName, { color: colors.text }]} numberOfLines={1}>
                {item.bank.split(' ')[0]} {item.bank.split(' ')[1] || ''}
              </Text>
              <Text style={[styles.bankTileDial, { color: colors.danger }]}>
                {item.dial}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Scenario Selector Tabs */}
      <View style={{ marginTop: SPACING.md }}>
        <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>
          Select what the caller is claiming
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scenarioPillsRow}>
          {SCENARIOS.map((s) => {
            const isSelected = selectedScenario.id === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => {
                  setSelectedScenario(s);
                  setCheckedIndices([]);
                }}
                activeOpacity={0.7}
                style={[
                  styles.scenarioPill,
                  {
                    backgroundColor: isSelected ? colors.dangerSurface : colors.card,
                    borderColor: isSelected ? colors.danger : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.scenarioPillText,
                    {
                      color: isSelected ? colors.danger : colors.text,
                      fontWeight: isSelected ? '800' : '500',
                    },
                  ]}
                >
                  {s.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Active Scenario Guidance Card */}
      <View
        style={[
          styles.guidanceCard,
          {
            backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : 'rgba(239, 68, 68, 0.04)',
            borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.2)',
          },
        ]}
      >
        <View style={styles.guidanceTop}>
          <Ionicons name="information-circle" size={20} color={colors.danger} style={{ marginRight: 6 }} />
          <Text style={[styles.guidanceTitle, { color: colors.danger }]}>
            How this scam works
          </Text>
        </View>
        <Text style={[styles.guidanceReason, { color: colors.text }]}>
          {selectedScenario.pauseReason}
        </Text>

        {/* Step by step checklist */}
        <Text style={[styles.checklistSectionLabel, { color: colors.textSecondary }]}>
          Verification checklist
        </Text>

        <View style={{ gap: 8, marginTop: 6 }}>
          {selectedScenario.checklist.map((step, idx) => {
            const isDone = checkedIndices.includes(idx);
            return (
              <TouchableOpacity
                key={idx}
                onPress={() => toggleCheck(idx)}
                activeOpacity={0.7}
                style={[
                  styles.stepCheckRow,
                  {
                    backgroundColor: isDone ? colors.successSurface : colors.surface,
                    borderColor: isDone ? colors.success : colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.stepCheckbox,
                    {
                      backgroundColor: isDone ? colors.success : 'transparent',
                      borderColor: isDone ? colors.success : colors.borderStrong,
                    },
                  ]}
                >
                  {isDone && <Ionicons name="checkmark" size={12} color="#ffffff" />}
                </View>
                <Text
                  style={[
                    styles.stepCheckText,
                    {
                      color: colors.text,
                      textDecorationLine: isDone ? 'line-through' : 'none',
                    },
                  ]}
                >
                  {step}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Structured Incident Complaint Preparation & Portal Workflow */}
      <View
        style={[
          styles.guidanceCard,
          { backgroundColor: colors.card, borderColor: colors.border, marginTop: SPACING.md },
        ]}
      >
        <Text style={[styles.sectionHeading, { color: colors.text }]}>
          Prepare Cybercrime Report (One-Confirmation)
        </Text>
        <Text style={[styles.sectionSubHeading, { color: colors.textMuted, marginBottom: 8 }]}>
          Generates a SHA-256 hashed dossier from your Evidence Vault. Official filing happens only on cybercrime.gov.in with your OTP/CAPTCHA.
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
          {INCIDENT_CATEGORIES.map((cat) => {
            const active = prepCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setPrepCategory(cat)}
                style={[
                  styles.scenarioPill,
                  {
                    marginRight: 6,
                    backgroundColor: active ? colors.primarySoft : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={{ fontSize: 11, color: active ? colors.primary : colors.textSecondary, fontWeight: active ? '700' : '500' }}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <TextInput
          value={prepContact}
          onChangeText={setPrepContact}
          placeholder="Suspect phone / UPI ID / URL (optional)"
          placeholderTextColor={colors.inputPlaceholder}
          style={{ borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS.md, padding: 10, color: colors.text, marginBottom: 8, backgroundColor: colors.surface }}
        />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
          <TextInput
            value={prepUtr}
            onChangeText={setPrepUtr}
            placeholder="UTR / Bank Ref (optional)"
            placeholderTextColor={colors.inputPlaceholder}
            style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS.md, padding: 10, color: colors.text, backgroundColor: colors.surface }}
          />
          <TextInput
            value={prepAmount}
            onChangeText={setPrepAmount}
            placeholder="Amount ₹"
            keyboardType="numeric"
            placeholderTextColor={colors.inputPlaceholder}
            style={{ width: 100, borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS.md, padding: 10, color: colors.text, backgroundColor: colors.surface }}
          />
        </View>
        <TextInput
          value={prepDescription}
          onChangeText={setPrepDescription}
          placeholder="Describe the incident briefly..."
          placeholderTextColor={colors.inputPlaceholder}
          multiline
          style={{ minHeight: 68, borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS.md, padding: 10, color: colors.text, marginBottom: 10, backgroundColor: colors.surface, textAlignVertical: 'top' }}
        />

        <TouchableOpacity
          onPress={handlePrepareComplaint}
          disabled={isPreparing}
          style={{ backgroundColor: colors.primary, paddingVertical: 12, borderRadius: RADIUS.md, alignItems: 'center' }}
        >
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
            {isPreparing ? 'Preparing Dossier...' : 'Prepare Complaint & Evidence Manifest'}
          </Text>
        </TouchableOpacity>

        {activeDraft && (
          <View style={{ marginTop: 12, padding: 10, borderRadius: RADIUS.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
              Status: {activeDraft.status} ({activeDraft.id})
            </Text>
            <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 2 }}>
              SHA-256: {activeDraft.reportSha256}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 6 }}>
              {activeDraft.reportText}
            </Text>

            {activeDraft.status !== 'DRAFT_CANCELLED' && (
              <View style={{ marginTop: 10, gap: 8 }}>
                <TextInput
                  value={ackInput}
                  onChangeText={setAckInput}
                  placeholder="Enter official acknowledgement no. (after filing)"
                  placeholderTextColor={colors.inputPlaceholder}
                  style={{ borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS.md, padding: 8, color: colors.text, backgroundColor: colors.card }}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    onPress={handleConfirmPortalSubmission}
                    style={{ flex: 1, backgroundColor: colors.primary, paddingVertical: 9, borderRadius: RADIUS.md, alignItems: 'center' }}
                  >
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>Confirm &amp; Open Portal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleCancelDraft}
                    style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: RADIUS.md, borderWidth: 1, borderColor: colors.dangerBorder }}
                  >
                    <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>Cancel Draft</Text>
                  </TouchableOpacity>
                </View>
                {(activeDraft.status === 'SUBMITTED_WITH_ACK' || activeDraft.status === 'AWAITING_PORTAL_SUBMISSION') && (
                  <TouchableOpacity
                    onPress={handleWithdrawRequest}
                    style={{ paddingVertical: 8, borderRadius: RADIUS.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}
                  >
                    <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '600' }}>
                      Generate Withdrawal / Correction Request
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
    paddingBottom: 90,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  headerSubtitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  closeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  closeBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heroCallCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 4,
    elevation: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  callCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  phoneDialIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  callCardMainHeading: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  tollFreeBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tollFreeBadgeText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
  },
  callCardSubtext: {
    color: '#fee2e2',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 14,
  },
  callActionCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  familyBroadcastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    marginTop: 8,
    gap: 10,
  },
  broadcastIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  broadcastTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  broadcastDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  sectionHeading: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginTop: 6,
  },
  sectionSubHeading: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: 6,
  },
  bankCardsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  bankTile: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    width: 140,
  },
  bankIconCircle: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  bankTileName: {
    fontSize: 12,
    fontWeight: '800',
  },
  bankTileDial: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
  },
  scenarioPillsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 6,
  },
  scenarioPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  scenarioPillText: {
    fontSize: 11,
  },
  guidanceCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1,
    marginTop: SPACING.sm,
  },
  guidanceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  guidanceTitle: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  guidanceReason: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 8,
  },
  checklistSectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginTop: 6,
  },
  stepCheckRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: 10,
  },
  stepCheckbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  stepCheckText: {
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
});
