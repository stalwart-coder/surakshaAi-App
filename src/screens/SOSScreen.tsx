import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Alert, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';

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
    label: '👮 Police / CBI Digital Arrest',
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
    label: '👨‍👩‍👦 Family in Jail / Hospital',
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
    label: '🏦 Bank Account Freeze / KYC Block',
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
    label: '📦 Courier / Customs Contraband',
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
  const [selectedScenario, setSelectedScenario] = useState(SCENARIOS[0]);
  const [checkedIndices, setCheckedIndices] = useState<number[]>([]);
  const [selectedBank, setSelectedBank] = useState<typeof BANK_FREEZE_DIRECTORY[0] | null>(null);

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
    const sosMessage = `🚨 *EMERGENCY SURAKSHA SOS ALERT*\n\nI am currently being targeted by a suspicious extortion/fraud call claiming to be authorities. \n\n⚠️ *I have triggered Suraksha AI Anti-Extortion Protocol.* Please call me or verify before sending any money on my behalf.`;
    const url = `whatsapp://send?text=${encodeURIComponent(sosMessage)}`;
    Linking.openURL(url).catch(() => {
      Share.share({ message: sosMessage }).catch(() => {});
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
            <Text style={[styles.headerTitle, { color: colors.text }]}>Suraksha SOS Command</Text>
            <Text style={[styles.headerSubtitle, { color: colors.danger }]}>ANTI-EXTORTION PAUSE PROTOCOL</Text>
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
              <Text style={styles.callCardMainHeading}>DIAL 1930 HELPLINE</Text>
              <View style={styles.tollFreeBadge}>
                <Text style={styles.tollFreeBadgeText}>TOLL-FREE</Text>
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
            1-Tap WhatsApp Family SOS Broadcast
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
          1-TAP EMERGENCY BANK ACCOUNT & UPI FREEZE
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
                📞 {item.dial}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Scenario Selector Tabs */}
      <View style={{ marginTop: SPACING.md }}>
        <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>
          SELECT YOUR EXTORTION THREAT TYPE:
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
            HOW THE SCAM WORKS:
          </Text>
        </View>
        <Text style={[styles.guidanceReason, { color: colors.text }]}>
          {selectedScenario.pauseReason}
        </Text>

        {/* Step by step checklist */}
        <Text style={[styles.checklistSectionLabel, { color: colors.textSecondary }]}>
          IMMEDIATE ACTION PROTOCOL (CHECK EACH STEP):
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
