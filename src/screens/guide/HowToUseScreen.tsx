import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING } from '../../theme/tokens';

const HOW_TO_SECTIONS = [
  {
    id: 'msg-scan',
    title: 'How to Scan a Message (SMS / WhatsApp)',
    icon: 'chatbox-ellipses-outline' as const,
    summary: 'Analyze text in English, Hindi, Hinglish, or Gujarati to detect fake bank blocks and electricity cut scams.',
    steps: [
      '1. Copy the suspicious SMS or WhatsApp message from your messaging app.',
      '2. Open Suraksha AI and tap "Scan Message".',
      '3. Paste the message into the box and tap "Run SurakshaNLP Intelligence Scan".',
      '4. View the Risk Meter, manipulation triggers (fear, urgency), and recommended actions.',
    ],
  },
  {
    id: 'link-scan',
    title: 'How to Inspect a Suspicious Link (URL)',
    icon: 'link-outline' as const,
    summary: 'Check if a website link is a fake phishing clone or contains hidden redirection traps.',
    steps: [
      '1. Copy the website link without opening it in your browser.',
      '2. In Scan Center, switch to the "Link" tab.',
      '3. Paste the URL (e.g. sbi-yono-update.in) and tap "Inspect Link Structure".',
      '4. Suraksha inspects domain age, brand imitation, and homograph deception signals.',
    ],
  },
  {
    id: 'screenshot-scan',
    title: 'How Screenshot OCR Analysis Works',
    icon: 'image-outline' as const,
    summary: 'Extract and analyze text directly from payment slips, WhatsApp chat screenshots, or fake police notice letters.',
    steps: [
      '1. Take a screenshot of the suspicious message or letter.',
      '2. Open "Screenshot" tab in Scan Center.',
      '3. Suraksha automatically extracts the visible text.',
      '4. You can edit any OCR typo before running the full AI scan.',
    ],
  },
  {
    id: 'sos-hub',
    title: 'How to Use Suraksha SOS in Active Emergencies',
    icon: 'warning-outline' as const,
    summary: 'When someone claims to be police, CBI, or says a family member is in jail/hospital.',
    steps: [
      '1. Tap the bright red SOS button in the center of the bottom navigation bar.',
      '2. Read the prominent "🛑 STOP. DO NOT SEND MONEY" directive to calm your panic.',
      '3. Select what the caller claims (Police arrest, Kidnapping, Bank freeze, Courier).',
      '4. Follow the 4-step emergency verification checklist and tap the direct 1930 Helpline dialer.',
    ],
  },
  {
    id: 'evidence-vault',
    title: 'How to Save Evidence for Police FIR',
    icon: 'lock-closed-outline' as const,
    summary: 'Create tamper-evident encrypted snapshots of scam conversations for formal reporting.',
    steps: [
      '1. After completing any scan, tap "Save Evidence".',
      '2. The item is saved with a unique Case Reference ID (e.g. SAI-EV-84920).',
      '3. Open Evidence Vault from Settings to export a compiled PDF/JSON dossier for Cyber Police.',
    ],
  },
  {
    id: 'privacy-guarantee',
    title: 'Privacy & On-Device Security Guarantee',
    icon: 'shield-checkmark-outline' as const,
    summary: 'Suraksha AI operates with strict privacy principles and zero personal data harvesting.',
    steps: [
      '1. Scanning heuristics run on-device and through secure encrypted backend pipelines.',
      '2. Your messages and personal contacts are never sold or shared with third parties.',
      '3. You can clear your entire local security cache at any time from Settings.',
    ],
  },
];

export const HowToUseScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { colors } = useTheme();
  const [expandedId, setExpandedId] = useState<string | null>(HOW_TO_SECTIONS[0].id);

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Header */}
      <View style={styles.topNav}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.textSecondary} />
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.textSecondary, marginLeft: 4 }]}>
            Back
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.header}>
        <View style={[styles.iconBox, { backgroundColor: colors.primaryMuted, borderColor: colors.primary }]}>
          <Ionicons name="book-outline" size={24} color={colors.primaryLight} />
        </View>
        <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text, marginTop: SPACING.md }]}>
          How to Use Suraksha AI
        </Text>
        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: SPACING.xs }]}>
          Step-by-step guidance for non-technical users and families
        </Text>
      </View>

      {/* Accordion Sections */}
      <View style={{ gap: SPACING.md, marginTop: SPACING.sm }}>
        {HOW_TO_SECTIONS.map((sec) => {
          const isExpanded = expandedId === sec.id;
          return (
            <View
              key={sec.id}
              style={[
                styles.sectionCard,
                { backgroundColor: colors.card, borderColor: isExpanded ? colors.primary : colors.border },
              ]}
            >
              <TouchableOpacity
                onPress={() => toggleExpand(sec.id)}
                activeOpacity={0.75}
                style={styles.sectionHeader}
              >
                <View style={[styles.secIconBox, { backgroundColor: colors.surface }]}>
                  <Ionicons name={sec.icon} size={20} color={colors.primaryLight} />
                </View>
                <View style={{ flex: 1, paddingRight: SPACING.xs }}>
                  <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>{sec.title}</Text>
                  <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 2 }]}>
                    {sec.summary}
                  </Text>
                </View>
                <Ionicons
                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.textMuted}
                />
              </TouchableOpacity>

              {isExpanded && (
                <View style={[styles.sectionBody, { borderTopColor: colors.border, backgroundColor: colors.surfaceMuted }]}>
                  <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.primaryLight, marginBottom: SPACING.xs }]}>
                    STEP-BY-STEP INSTRUCTIONS:
                  </Text>
                  {sec.steps.map((st, i) => (
                    <Text key={i} style={[TYPOGRAPHY.bodyRegular, { color: colors.text, marginBottom: 4 }]}>
                      {st}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: 100,
  },
  topNav: {
    marginBottom: SPACING.sm,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  header: {
    marginBottom: SPACING.lg,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  secIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionBody: {
    padding: SPACING.md,
    borderTopWidth: 1,
  },
});
