import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { PrimaryButton, SurakshaLogo } from '../components/ui';

interface SlideData {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  highlights: { label: string; detail: string }[];
}

const SLIDES: SlideData[] = [
  {
    id: 'multilingual',
    tag: 'Multilingual Detection',
    title: 'Detect scams in your everyday language',
    subtitle:
      'Analyse suspicious SMS, WhatsApp messages, and forwarded texts in English, Hindi, Hinglish, Gujarati, Gujlish, Bengali, and Tamil.',
    icon: 'chatbox-ellipses-outline',
    highlights: [
      { label: 'On-device AI', detail: 'Core scam detection works even without mobile data.' },
      { label: 'Clear explanations', detail: 'Understand why a message was flagged before acting.' },
    ],
  },
  {
    id: 'verification',
    tag: 'Links, Numbers & UPI',
    title: 'Verify suspicious links and payment requests',
    subtitle:
      'Check unfamiliar URLs, unknown phone numbers, and UPI IDs before you click, reply, or send money.',
    icon: 'link-outline',
    highlights: [
      { label: 'Link inspection', detail: 'Detects shortened URLs and lookalike banking domains.' },
      { label: 'Screenshot & voice scan', detail: 'Extract text from images or review call recordings.' },
    ],
  },
  {
    id: 'privacy',
    tag: 'Private by Design',
    title: 'Stay alert without losing control of your data',
    subtitle:
      'Turn on optional background notification monitoring and review detected threats on your own device.',
    icon: 'lock-closed-outline',
    highlights: [
      { label: 'Explicit permissions', detail: 'Only monitor the sources you choose to enable.' },
      { label: 'Emergency help', detail: 'Fast access to official 1930 cybercrime helpline steps.' },
    ],
  },
];

export const OnboardingScreen: React.FC = () => {
  const { completeOnboarding, preferences, updatePermission } = useSecurity();
  const { colors } = useTheme();
  const [currentSlide, setCurrentSlide] = useState(0);

  const isPermissionsStep = currentSlide >= SLIDES.length;

  const handleNext = () => {
    if (currentSlide < SLIDES.length) {
      setCurrentSlide(currentSlide + 1);
    } else {
      completeOnboarding();
    }
  };

  const slide = SLIDES[Math.min(currentSlide, SLIDES.length - 1)];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.topHeader}>
        <View style={styles.brandRow}>
          <SurakshaLogo size={34} />
          <View>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>Suraksha AI</Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>Digital Fraud Protection</Text>
          </View>
        </View>

        <TouchableOpacity onPress={completeOnboarding} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>Skip</Text>
        </TouchableOpacity>
      </View>

      {!isPermissionsStep ? (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.heroWrap}>
            <View
              style={[
                styles.heroCircle,
                { backgroundColor: colors.primarySoft, borderColor: colors.border },
              ]}
            >
              <Ionicons name={slide.icon} size={34} color={colors.primary} />
            </View>
            <View style={[styles.tagChip, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[TYPOGRAPHY.caption, { color: colors.primary }]}>{slide.tag}</Text>
            </View>
            <Text style={[TYPOGRAPHY.heroTitle, { color: colors.text, textAlign: 'center', marginTop: SPACING.sm }]}>
              {slide.title}
            </Text>
            <Text
              style={[
                TYPOGRAPHY.bodyRegular,
                { color: colors.textSecondary, textAlign: 'center', marginTop: SPACING.sm },
              ]}
            >
              {slide.subtitle}
            </Text>
          </View>

          <View style={styles.highlightsList}>
            {slide.highlights.map((item) => (
              <View
                key={item.label}
                style={[styles.highlightCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={[styles.checkDot, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="checkmark" size={16} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>{item.label}</Text>
                  <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
                    {item.detail}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.footerControls}>
            <View style={styles.dotsRow}>
              {[...SLIDES, { id: 'permissions' }].map((item, i) => (
                <View
                  key={item.id}
                  style={[
                    styles.dot,
                    {
                      width: i === currentSlide ? 22 : 7,
                      backgroundColor: i === currentSlide ? colors.primary : colors.borderStrong,
                    },
                  ]}
                />
              ))}
            </View>

            <PrimaryButton
              label={currentSlide === SLIDES.length - 1 ? 'Continue to setup' : 'Next'}
              icon="arrow-forward"
              onPress={handleNext}
            />
          </View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.heroWrap}>
            <View
              style={[
                styles.heroCircle,
                { backgroundColor: colors.primarySoft, borderColor: colors.border },
              ]}
            >
              <Ionicons name="shield-checkmark-outline" size={34} color={colors.primary} />
            </View>
            <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text, textAlign: 'center', marginTop: SPACING.md }]}>
              Choose how Suraksha AI protects you
            </Text>
            <Text
              style={[
                TYPOGRAPHY.bodyRegular,
                { color: colors.textSecondary, textAlign: 'center', marginTop: SPACING.xs },
              ]}
            >
              You can change these preferences at any time in Settings.
            </Text>
          </View>

          <View style={[styles.permCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.permRow}>
              <View style={{ flex: 1, paddingRight: SPACING.md }}>
                <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>Security alerts</Text>
                <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
                  Show notifications when a suspicious message is detected.
                </Text>
              </View>
              <Switch
                value={preferences.permissions.notifications}
                onValueChange={(val) => updatePermission('notifications', val)}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.permRow}>
              <View style={{ flex: 1, paddingRight: SPACING.md }}>
                <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>Message screening</Text>
                <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
                  Check incoming SMS and supported chat notifications locally.
                </Text>
              </View>
              <Switch
                value={preferences.permissions.messages}
                onValueChange={(val) => updatePermission('messages', val)}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          <View style={styles.footerControls}>
            <PrimaryButton
              label="Get started"
              icon="shield-checkmark-outline"
              onPress={completeOnboarding}
            />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
    justifyContent: 'space-between',
  },
  heroWrap: {
    alignItems: 'center',
    paddingTop: SPACING.md,
  },
  heroCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  tagChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  highlightsList: {
    gap: SPACING.sm,
    marginVertical: SPACING.lg,
  },
  highlightCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  checkDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  permCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
    marginVertical: SPACING.lg,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.xs,
  },
  divider: {
    height: 1,
    marginVertical: SPACING.md,
  },
  footerControls: {
    gap: SPACING.md,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
});
