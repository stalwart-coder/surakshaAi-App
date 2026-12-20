import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../theme/ThemeContext";
import { RADIUS, SPACING } from "../theme/tokens";
import { TYPOGRAPHY } from "../theme/typography";
import { PrimaryButton } from "../components/ui";
import { requestSmsPermission } from "../services/monitoring/smsMonitor";
import { requestMicrophonePermission } from "../services/audio/callGuardService";
import { openNotificationAccessSettings } from "../services/monitoring/notificationListenerGuide";
import { surakshaStorage, STORAGE_KEYS } from "../services/storage/asyncStorage";

interface PermissionOnboardingScreenProps {
  onComplete: () => void;
}

type StepKey = "sms" | "notification" | "microphone";

interface Step {
  key: StepKey;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  note: string;
  buttonLabel: string;
  optional: boolean;
}

const STEPS: Step[] = [
  {
    key: "sms",
    icon: "chatbox-ellipses-outline",
    title: "SMS screening",
    description:
      "Allow Suraksha AI to check incoming SMS alerts locally for common scam indicators.\n\nOnly flagged messages are highlighted. Safe personal messages stay private on your device.",
    note: "You can change this anytime in Notification Access settings.",
    buttonLabel: "Enable SMS screening",
    optional: true,
  },
  {
    key: "notification",
    icon: "notifications-outline",
    title: "WhatsApp and Telegram alerts",
    description:
      "Grant Notification Access in Android Settings to screen incoming notification previews.\n\nSuraksha AI only checks notification preview text and never reads full chat history.",
    note: "Android requires you to enable Notification Access manually in system settings.",
    buttonLabel: "Open Notification Settings",
    optional: true,
  },
  {
    key: "microphone",
    icon: "mic-outline",
    title: "Live Call Guard",
    description:
      "Allow optional microphone access when you want to check suspicious calls on speakerphone.\n\nListening only runs while Call Guard is switched on manually.",
    note: "The microphone stays off unless you turn on Call Guard.",
    buttonLabel: "Enable microphone access",
    optional: true,
  },
];

export const PermissionOnboardingScreen: React.FC<PermissionOnboardingScreenProps> = ({
  onComplete,
}) => {
  const { colors } = useTheme();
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
      // Proceed even if permission is declined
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
    if (s === "granted") return colors.success;
    if (s === "denied") return colors.textMuted;
    return colors.borderStrong;
  };

  const getStatusIcon = (key: StepKey): keyof typeof Ionicons.glyphMap => {
    const s = statuses[key];
    if (s === "granted") return "checkmark-circle-outline";
    if (s === "denied") return "close-circle-outline";
    return "ellipse-outline";
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.topRow}>
        <View style={styles.progressRow}>
          {STEPS.map((s, i) => (
            <View
              key={s.key}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    i === currentStep
                      ? colors.primary
                      : i < currentStep
                        ? colors.success
                        : colors.borderStrong,
                  width: i === currentStep ? 22 : 8,
                },
              ]}
            />
          ))}
        </View>
        <TouchableOpacity onPress={finishOnboarding}>
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>Skip setup</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.iconBox,
            { backgroundColor: colors.primarySoft, borderColor: colors.border },
          ]}
        >
          <Ionicons name={step.icon} size={32} color={colors.primary} />
        </View>

        <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginBottom: 4 }]}>
          Step {currentStep + 1} of {STEPS.length}
        </Text>

        <Text style={[TYPOGRAPHY.heroTitle, { color: colors.text, marginBottom: SPACING.sm }]}>
          {step.title}
        </Text>

        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginBottom: SPACING.md }]}>
          {step.description}
        </Text>

        <View
          style={[
            styles.noteBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
          <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, flex: 1 }]}>
            {step.note}
          </Text>
        </View>

        {currentStep > 0 && (
          <View style={styles.statusList}>
            {STEPS.slice(0, currentStep).map((s) => (
              <View key={s.key} style={styles.statusRow}>
                <Ionicons name={getStatusIcon(s.key)} size={18} color={getStatusColor(s.key)} />
                <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary }]}>{s.title}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <View
        style={[
          styles.footer,
          { borderTopColor: colors.border, backgroundColor: colors.card },
        ]}
      >
        <PrimaryButton
          label={loading ? "Please wait..." : step.buttonLabel}
          onPress={handleAction}
          loading={loading}
          disabled={loading}
        />

        <TouchableOpacity style={styles.skipBtn} onPress={goNext} activeOpacity={0.7}>
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.textSecondary }]}>
            Not now
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
  },
  iconBox: {
    width: 68,
    height: 68,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: SPACING.md,
  },
  noteBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: SPACING.md,
  },
  statusList: {
    gap: SPACING.xs,
    marginTop: SPACING.sm,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  footer: {
    padding: SPACING.lg,
    borderTopWidth: 1,
    gap: SPACING.sm,
  },
  skipBtn: {
    alignItems: "center",
    paddingVertical: 8,
  },
});
