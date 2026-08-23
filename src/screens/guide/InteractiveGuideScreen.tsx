import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../../theme/tokens';

const GUIDE_STEPS = [
  {
    step: 'STEP 1 OF 4',
    title: 'Multi-Vector Threat Scanning',
    subtitle: 'Scan any suspicious communication across 5 threat channels before you click or reply.',
    iconName: 'scan' as const,
    points: [
      { icon: 'chatbox-ellipses-outline' as const, label: 'Messages', desc: 'SMS, WhatsApp, Telegram, Hinglish, Gujlish' },
      { icon: 'link-outline' as const, label: 'Links & URLs', desc: 'Phishing websites, Punycode tricks, shortened URLs' },
      { icon: 'image-outline' as const, label: 'Screenshots', desc: 'OCR visual scanner with editable text overlay' },
      { icon: 'call-outline' as const, label: 'Phone & Transcripts', desc: 'National scam registry & Skype voice call analysis' },
    ],
  },
  {
    step: 'STEP 2 OF 4',
    title: 'Explainable AI Intelligence',
    subtitle: 'Suraksha AI doesn’t just say "Safe" or "Scam" — it explains WHY something is dangerous.',
    iconName: 'sparkles' as const,
    points: [
      { icon: 'speedometer-outline' as const, label: 'Calibrated Risk Meter', desc: 'Precision score from 0% Safe to 100% Critical danger' },
      { icon: 'globe-outline' as const, label: 'Script Ratio Analysis', desc: 'Understands mixed Indian dialects & Romanized spellings' },
      { icon: 'shield-outline' as const, label: 'Manipulation Radar', desc: 'Exposes psychological fear, urgency, and fake authority' },
    ],
  },
  {
    step: 'STEP 3 OF 4',
    title: 'Actionable Safety & Evidence',
    subtitle: 'Get clear, step-by-step guidance on what to do immediately to stay safe.',
    iconName: 'checkmark-circle-outline' as const,
    points: [
      { icon: 'checkbox-outline' as const, label: 'Step-by-Step Playbook', desc: 'Interactive verification tasks before sending money' },
      { icon: 'lock-closed-outline' as const, label: 'Encrypted Evidence Vault', desc: 'Store timestamped case logs for police FIR filing' },
      { icon: 'flag-outline' as const, label: 'Community Alert Network', desc: 'Report new modus operandi to protect other citizens' },
    ],
  },
  {
    step: 'STEP 4 OF 4',
    title: 'Suraksha SOS Emergency Hub',
    subtitle: 'When an extortionist is actively calling, open SOS for an instant high-urgency pause.',
    iconName: 'warning' as const,
    points: [
      { icon: 'hand-left-outline' as const, label: '🛑 STOP Directive', desc: 'Calms panic so you do not transfer money under fear' },
      { icon: 'call-outline' as const, label: '1-Tap 1930 Helpline', desc: 'Direct dialer for National Cyber Crime Helpline' },
      { icon: 'shield-half-outline' as const, label: 'Digital Arrest Shield', desc: 'Countermeasures against fake police and CBI video calls' },
    ],
  },
];

export const InteractiveGuideScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const { colors } = useTheme();
  const [currentStep, setCurrentStep] = useState(0);

  const current = GUIDE_STEPS[currentStep];
  const isLast = currentStep === GUIDE_STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      onComplete();
    } else {
      setCurrentStep((c) => c + 1);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.container}>
        {/* Top Nav Header */}
        <View style={styles.topHeader}>
          <View style={[styles.stepPill, { backgroundColor: colors.primaryMuted, borderColor: colors.primary }]}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '800' }]}>
              {current.step}
            </Text>
          </View>

          <TouchableOpacity onPress={onComplete} style={styles.skipBtn}>
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.textMuted }]}>Skip Guide</Text>
          </TouchableOpacity>
        </View>

        {/* Content Body */}
        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          {/* Main Hero Icon */}
          <View style={[styles.heroIconBox, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
            <Ionicons name={current.iconName} size={36} color={colors.primaryLight} />
          </View>

          <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text, textAlign: 'center', marginTop: SPACING.md }]}>
            {current.title}
          </Text>

          <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, textAlign: 'center', marginTop: SPACING.xs }]}>
            {current.subtitle}
          </Text>

          {/* Interactive Feature Cards */}
          <View style={styles.pointsList}>
            {current.points.map((pt, idx) => (
              <View
                key={idx}
                style={[
                  styles.pointCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={[styles.pointIconBox, { backgroundColor: colors.primaryMuted }]}>
                  <Ionicons name={pt.icon} size={20} color={colors.primaryLight} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text }]}>{pt.label}</Text>
                  <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 2 }]}>
                    {pt.desc}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>

        {/* Bottom Pager & Action Button */}
        <View style={[styles.bottomBar, { borderTopColor: colors.border }]}>
          {/* Dot Indicators */}
          <View style={styles.dotsRow}>
            {GUIDE_STEPS.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  {
                    width: i === currentStep ? 24 : 6,
                    backgroundColor: i === currentStep ? colors.primary : colors.borderStrong,
                  },
                ]}
              />
            ))}
          </View>

          {/* Next Button */}
          <TouchableOpacity
            onPress={handleNext}
            activeOpacity={0.85}
            style={[styles.nextBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[TYPOGRAPHY.buttonPrimary, { color: '#ffffff' }]}>
              {isLast ? 'Get Started' : 'Next Step'}
            </Text>
            <Ionicons name={isLast ? 'shield-checkmark' : 'arrow-forward'} size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  stepPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  skipBtn: {
    padding: SPACING.xs,
  },
  scrollBody: {
    alignItems: 'center',
    paddingBottom: SPACING.xl,
  },
  heroIconBox: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.xl,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  pointsList: {
    width: '100%',
    gap: SPACING.sm,
    marginTop: SPACING.xl,
  },
  pointCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    gap: SPACING.md,
  },
  pointIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomBar: {
    paddingVertical: SPACING.lg,
    borderTopWidth: 1,
    gap: SPACING.md,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: RADIUS.full,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    gap: SPACING.xs,
  },
});
