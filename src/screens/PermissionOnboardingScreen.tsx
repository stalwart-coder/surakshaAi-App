import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../theme/ThemeContext";
import { RADIUS, SPACING } from "../theme/tokens";
import { TYPOGRAPHY } from "../theme/typography";
import { requestSmsPermission, checkSmsPermission } from "../services/monitoring/smsMonitor";
import { requestMicrophonePermission, checkMicrophonePermission } from "../services/audio/callGuardService";
import { openNotificationAccessSettings } from "../services/monitoring/notificationListenerGuide";
import { surakshaStorage, STORAGE_KEYS } from "../services/storage/asyncStorage";

interface PermissionOnboardingScreenProps {
  onComplete: () => void;
}

type StepKey = "sms" | "notification" | "microphone";

interface Step {
  key: StepKey;
  icon: string;
  iconColor: string;
  title: string;
  description: string;
  note: string;
  buttonLabel: string;
  optional: boolean;
}

const STEPS: Step[] = [
  {
    key: "sms",
    icon: "mail-open",
    iconColor: "#22c55e",
    title: "SMS Scam Protection",
    description: "Allow Suraksha AI to check your SMS inbox for scam messages.\n\nNew messages are scanned automatically. Suspicious ones are sent to the AI for analysis. Safe messages are never stored or uploaded.",
    note: "You can disable this at any time in Auto Protection Settings.",
    buttonLabel: "Enable SMS Protection",
    optional: false,
  },
  {
    key: "notification",
    icon: "notifications",
    iconColor: "#f59e0b",
    title: "WhatsApp & Telegram Protection",
    description: "Allow Suraksha AI to access Notification Access in Android Settings.\n\nThis lets it analyze the text visible in WhatsApp and Telegram notifications.\n\nNote: Full encrypted chats are never accessible — only the preview text shown in your notification tray.",
    note: "Android requires you to grant this manually in system settings.",
    buttonLabel: "Open Notification Access Settings",
    optional: true,
  },
  {
    key: "microphone",
    icon: "mic",
    iconColor: "#ef4444",
    title: "Live Call Guard",
    description: "Allow microphone access to use Live Call Guard.\n\nWhen enabled, Call Guard listens for known scam speech patterns — such as digital arrest threats, fake police calls, or pressure to transfer money.\n\nRecording only runs when you manually activate Call Guard.",
    note: "Microphone is never used without your explicit activation.",
    buttonLabel: "Enable Microphone Access",
    optional: true,
  },
];

export const PermissionOnboardingScreen: React.FC<PermissionOnboardingScreenProps> = ({ onComplete }) => {
  const { colors, isDark } = useTheme();
  const [currentStep, setCurrentStep] = useState(0);
  const [statuses, setStatuses] = useState<Record<StepKey, "idle" | "granted" | "denied">>({
    sms: "idle",
    notification: "idle",
    microphone: "idle",
  });
  const [loading, setLoading] = useState(false);

  const step = STEPS[currentStep];

  const handleAction = async () => {
    setLoading(true);
    const key = step.key;

    // 5-second timeout so the button never stays stuck
    const withTimeout = <T,>(promise: Promise<T>, fallback: T): Promise<T> =>
      Promise.race([
        promise,
        new Promise<T>((resolve) => setTimeout(() => resolve(fallback), 5000)),
      ]);

    try {
      if (key === "sms") {
        const granted = await withTimeout(requestSmsPermission(), false);
        setStatuses((s) => ({ ...s, sms: granted ? "granted" : "denied" }));
      } else if (key === "notification") {
        await withTimeout(openNotificationAccessSettings(), undefined);
        setStatuses((s) => ({ ...s, notification: "granted" }));
      } else if (key === "microphone") {
        const granted = await withTimeout(requestMicrophonePermission(), false);
        setStatuses((s) => ({ ...s, microphone: granted ? "granted" : "denied" }));
      }
    } catch {
      // permission request failed — proceed anyway
    } finally {
      setLoading(false);
      goNext();
    }
  };

  const goNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      finishOnboarding();
    }
  };

  const finishOnboarding = async () => {
    await surakshaStorage.setString(STORAGE_KEYS.PERMISSION_ONBOARDING_DONE, "true");
    onComplete();
  };

  const getStatusColor = (key: StepKey) => {
    const s = statuses[key];
    if (s === "granted") return "#22c55e";
    if (s === "denied") return "#ef4444";
    return colors.border;
  };

  const getStatusIcon = (key: StepKey) => {
    const s = statuses[key];
    if (s === "granted") return "checkmark-circle";
    if (s === "denied") return "close-circle";
    return "ellipse-outline";
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Progress dots */}
      <View style={styles.progressRow}>
        {STEPS.map((s, i) => (
          <View
            key={s.key}
            style={[
              styles.dot,
              {
                backgroundColor: i === currentStep
                  ? colors.primary
                  : i < currentStep
                  ? "#22c55e"
                  : colors.border,
                width: i === currentStep ? 24 : 8,
              },
            ]}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Icon */}
        <View style={[styles.iconBox, { backgroundColor: step.iconColor + "22" }]}>
          <Ionicons name={step.icon as any} size={40} color={step.iconColor} />
        </View>

        {/* Step label */}
        <Text style={[styles.stepLabel, { color: colors.textMuted }]}>
          STEP {currentStep + 1} OF {STEPS.length}
        </Text>

        <Text style={[styles.title, { color: colors.text }]}>{step.title}</Text>

        <Text style={[styles.description, { color: colors.textSecondary }]}>
          {step.description}
        </Text>

        {/* Note */}
        <View style={[styles.noteBox, { backgroundColor: isDark ? "rgba(99,102,241,0.08)" : "#f5f3ff", borderColor: colors.border }]}>
          <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} />
          <Text style={[styles.noteText, { color: colors.textMuted }]}>{step.note}</Text>
        </View>

        {/* Previous step statuses */}
        <View style={styles.statusList}>
          {STEPS.slice(0, currentStep).map((s) => (
            <View key={s.key} style={styles.statusRow}>
              <Ionicons name={getStatusIcon(s.key) as any} size={16} color={getStatusColor(s.key)} />
              <Text style={[styles.statusText, { color: colors.textSecondary }]}>{s.title}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Action buttons */}
      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.card }]}>
        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: step.iconColor }]}
          onPress={handleAction}
          activeOpacity={0.8}
          disabled={loading}
        >
          <Text style={styles.primaryBtnText}>
            {loading ? "Please wait..." : step.buttonLabel}
          </Text>
        </TouchableOpacity>

        {/* Always show Skip so user is never blocked */}
        <TouchableOpacity style={styles.skipBtn} onPress={goNext} activeOpacity={0.7}>
          <Text style={[styles.skipText, { color: colors.textMuted }]}>
            {step.optional ? "Skip for now" : "Skip this step"}
          </Text>
        </TouchableOpacity>

        {/* Skip All shortcut */}
        <TouchableOpacity
          style={[styles.skipAllBtn, { borderColor: colors.border }]}
          onPress={finishOnboarding}
          activeOpacity={0.7}
        >
          <Text style={[styles.skipAllText, { color: colors.textMuted }]}>Skip All & Open App</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: SPACING.lg, paddingTop: SPACING.lg, paddingBottom: SPACING.sm },
  dot: { height: 8, borderRadius: 4 },
  content: { paddingHorizontal: SPACING.lg, paddingBottom: 200 },
  iconBox: { width: 80, height: 80, borderRadius: RADIUS.xl, justifyContent: "center", alignItems: "center", marginBottom: SPACING.md },
  stepLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.6, marginBottom: 6 },
  title: { fontSize: 22, fontWeight: "900", marginBottom: SPACING.sm },
  description: { fontSize: 14, lineHeight: 22, marginBottom: SPACING.md },
  noteBox: { flexDirection: "row", gap: 8, padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.md },
  noteText: { flex: 1, fontSize: 12, lineHeight: 17 },
  statusList: { gap: SPACING.xs, marginTop: SPACING.sm },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusText: { fontSize: 13, fontWeight: "600" },
  footer: { position: "absolute", bottom: 0, left: 0, right: 0, padding: SPACING.lg, borderTopWidth: StyleSheet.hairlineWidth, gap: SPACING.sm },
  primaryBtn: { borderRadius: RADIUS.lg, paddingVertical: 14, alignItems: "center" },
  primaryBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  skipBtn: { alignItems: "center", paddingVertical: 8 },
  skipText: { fontSize: 13 },
  skipAllBtn: { alignItems: "center", paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  skipAllText: { fontSize: 12 },
  finishBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: RADIUS.lg, paddingVertical: 14 },
  finishBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },
});

