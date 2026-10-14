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
    id: 'auto-protection',
    title: 'Automatic Background Scam Detection',
    icon: 'shield-checkmark-outline' as const,
    summary: 'Suraksha AI automatically analyzes suspicious notifications from WhatsApp, Telegram, and SMS in the background.',
    steps: [
      '1. Enable Notification Access in Android Settings (guided in Auto Protection).',
      '2. When an incoming message notification arrives from WhatsApp, Telegram, or SMS, Suraksha AI scans it in the background.',
      '3. If a high-risk threat or extortion cue is detected, a high-priority warning notification is posted immediately.',
      '4. Tap the notification to view the full threat dossier and recommended safety playbook.',
    ],
  },
  {
    id: 'share-to-suraksha',
    title: 'Share Directly to Suraksha AI',
    icon: 'share-social-outline' as const,
    summary: 'Share any text message, link, screenshot, or audio note directly from another app with zero manual copy-pasting.',
    steps: [
      '1. In WhatsApp, Telegram, Files, or Voice Recorder, select the suspicious content.',
      '2. Tap "Share" and select "Suraksha AI" from the Android share sheet.',
      '3. Suraksha AI automatically receives and analyzes the content with AI heuristics.',
      '4. View the Risk Meter, manipulation breakdown, and official helpline assistance immediately.',
    ],
  },
  {
    id: 'screenshot-scan',
    title: 'Screenshot & Visual Evidence Analysis',
    icon: 'image-outline' as const,
    summary: 'Scan payment receipts, fake police warrants, or chat screenshots directly.',
    steps: [
      '1. Take a screenshot of the suspicious message or letter.',
      '2. Share the screenshot to Suraksha AI, or pick it from Gallery / Camera.',
      '3. Multilingual OCR extracts the text and runs deep scam signature analysis.',
      '4. Receive instant verdict on impersonation, fake logos, and phishing links.',
    ],
  },
  {
    id: 'voice-call-guard',
    title: 'Voice Note & Live Call Guard',
    icon: 'mic-outline' as const,
    summary: 'Analyze forwarded audio notes or activate Live Microphone Guard during unknown calls.',
    steps: [
      '1. Share any audio recording or voice note to Suraksha AI for AI speech-to-text transcription.',
      '2. Or activate Live Call Guard and put unknown calls on speakerphone.',
      '3. Suraksha AI monitors for Digital Arrest threats, extortion demands, and legal intimidation.',
      '4. If a scam is detected, an alert sounds immediately.',
    ],
  },
  {
    id: 'sos-hub',
    title: 'Suraksha SOS Emergency Hub',
    icon: 'warning-outline' as const,
    summary: 'When someone claims to be police, CBI, or demands emergency money.',
    steps: [
      '1. Tap the bright red SOS button in the bottom navigation bar.',
      '2. Read the prominent "🛑 STOP. DO NOT SEND MONEY" directive to stay calm.',
      '3. Select what the caller claims (Digital arrest, Hospital emergency, Bank freeze).',
      '4. Follow the 4-step emergency verification checklist and tap the direct 1930 Helpline dialer.',
    ],
  },
  {
    id: 'evidence-vault',
    title: 'Save Evidence for Police FIR',
    icon: 'lock-closed-outline' as const,
    summary: 'Create tamper-evident encrypted snapshots of scam conversations for formal reporting.',
    steps: [
      '1. After completing any scan, tap "Save Evidence".',
      '2. The item is saved with a unique Case Reference ID (e.g. SAI-EV-84920).',
      '3. Open Evidence Vault from Settings to export a compiled dossier for Cyber Police.',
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
