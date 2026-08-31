import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../theme/ThemeContext";
import { RADIUS, SPACING } from "../theme/tokens";
import { TYPOGRAPHY } from "../theme/typography";
import { requestSmsPermission, checkSmsPermission } from "../services/monitoring/smsMonitor";
import { checkMicrophonePermission, requestMicrophonePermission } from "../services/audio/callGuardService";
import { openNotificationAccessSettings } from "../services/monitoring/notificationListenerGuide";
import { registerSmsBackgroundTask, unregisterSmsBackgroundTask } from "../tasks/smsBackgroundTask";
import { surakshaStorage, STORAGE_KEYS } from "../services/storage/asyncStorage";

interface AutoProtectionSettings {
  smsProtection: boolean;
  smsAnalyzeAll: boolean;
  whatsappProtection: boolean;
  telegramProtection: boolean;
  clipboardMonitor: boolean;
  callGuard: boolean;
  saveHistory: boolean;
}

const DEFAULT_SETTINGS: AutoProtectionSettings = {
  smsProtection: false,
  smsAnalyzeAll: false,
  whatsappProtection: false,
  telegramProtection: false,
  clipboardMonitor: true,
  callGuard: false,
  saveHistory: true,
};

interface PermissionStatus {
  sms: boolean;
  microphone: boolean;
  notifications: boolean;
}

interface AutoProtectionScreenProps {
  onBack?: () => void;
}

type StatusBadge = "active" | "permission_required" | "unavailable";

const STATUS_CONFIG: Record<StatusBadge, { label: string; icon: string; color: string }> = {
  active: { label: "Active", icon: "checkmark-circle", color: "#22c55e" },
  permission_required: { label: "Permission Required", icon: "alert-circle", color: "#f59e0b" },
  unavailable: { label: "Not Available", icon: "close-circle", color: "#ef4444" },
};

export const AutoProtectionScreen: React.FC<AutoProtectionScreenProps> = ({ onBack }) => {
  const { colors, isDark } = useTheme();
  const [settings, setSettings] = useState<AutoProtectionSettings>(DEFAULT_SETTINGS);
  const [permissions, setPermissions] = useState<PermissionStatus>({
    sms: false,
    microphone: false,
    notifications: false,
  });
  const [refreshing, setRefreshing] = useState(false);

  const loadState = useCallback(async () => {
    // Load saved settings
    const saved = await surakshaStorage.getItem<AutoProtectionSettings>(STORAGE_KEYS.AUTO_SETTINGS);
    if (saved) setSettings(saved);

    // Check actual permission status
    const [smsPerm, micPerm] = await Promise.all([
      checkSmsPermission(),
      checkMicrophonePermission(),
    ]);
    setPermissions({ sms: smsPerm, microphone: micPerm, notifications: true });
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const saveSettings = async (updated: AutoProtectionSettings) => {
    setSettings(updated);
    await surakshaStorage.setItem(STORAGE_KEYS.AUTO_SETTINGS, updated);
  };

  const handleToggle = async (key: keyof AutoProtectionSettings, value: boolean) => {
    if (key === "smsProtection" && value) {
      if (!permissions.sms) {
        const granted = await requestSmsPermission();
        if (!granted) {
          Alert.alert(
            "Permission Required",
            "Suraksha AI needs SMS permission to automatically detect scam messages. Go to Settings → Permissions → SMS and allow access.",
            [{ text: "OK" }]
          );
          return;
        }
        setPermissions((p) => ({ ...p, sms: true }));
      }
      await registerSmsBackgroundTask();
    }

    if (key === "smsProtection" && !value) {
      await unregisterSmsBackgroundTask();
    }

    if (key === "callGuard" && value) {
      if (!permissions.microphone) {
        const granted = await requestMicrophonePermission();
        if (!granted) {
          Alert.alert(
            "Microphone Permission Required",
            "Live Call Guard needs microphone access to analyze speech in real time.",
            [{ text: "OK" }]
          );
          return;
        }
        setPermissions((p) => ({ ...p, microphone: true }));
      }
    }

    if ((key === "whatsappProtection" || key === "telegramProtection") && value) {
      Alert.alert(
        "Notification Access Required",
        "To analyze WhatsApp and Telegram messages automatically, Suraksha AI needs Notification Access in Android Settings.\n\nTapping 'Open Settings' will take you there. Find 'Suraksha AI' and turn it ON.",
        [
          { text: "Not Now", style: "cancel" },
          { text: "Open Settings", onPress: openNotificationAccessSettings },
        ]
      );
      // We show the setting as enabled with a 'setup required' indicator
    }

    const updated = { ...settings, [key]: value };
    await saveSettings(updated);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadState();
    setRefreshing(false);
  };

  const getStatusBadge = (
    enabled: boolean,
    permissionOk: boolean,
    alwaysAvailable = false
  ): StatusBadge => {
    if (!enabled) return "permission_required";
    if (alwaysAvailable) return "active";
    return permissionOk ? "active" : "permission_required";
  };

  const renderStatusBadge = (status: StatusBadge) => {
    const cfg = STATUS_CONFIG[status];
    return (
      <View style={[styles.badge, { backgroundColor: isDark ? "rgba(0,0,0,0.3)" : "#f3f4f6" }]}>
        <Ionicons name={cfg.icon as any} size={11} color={cfg.color} />
        <Text style={[styles.badgeText, { color: cfg.color }]}>{cfg.label}</Text>
      </View>
    );
  };

  const ToggleRow = ({
    icon,
    iconColor,
    title,
    subtitle,
    settingKey,
    statusBadge,
    onRequestPermission,
  }: {
    icon: string;
    iconColor: string;
    title: string;
    subtitle: string;
    settingKey: keyof AutoProtectionSettings;
    statusBadge: StatusBadge;
    onRequestPermission?: () => void;
    alwaysAvailable?: boolean;
  }) => (
    <View style={[styles.toggleRow, { borderBottomColor: colors.border }]}>
      <View style={[styles.toggleIcon, { backgroundColor: iconColor + "22" }]}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <TouchableOpacity
        style={{ flex: 1, paddingRight: SPACING.sm }}
        onPress={onRequestPermission}
        activeOpacity={onRequestPermission ? 0.7 : 1}
      >
        <Text style={[styles.toggleTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.toggleSubtitle, { color: colors.textMuted }]}>{subtitle}</Text>
        <View style={{ marginTop: 4 }}>{renderStatusBadge(statusBadge)}</View>
      </TouchableOpacity>
      <Switch
        value={settings[settingKey] as boolean}
        onValueChange={(val) => handleToggle(settingKey, val)}
        trackColor={{ false: colors.borderStrong, true: iconColor }}
        thumbColor="#fff"
      />
    </View>
  );

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {/* Header */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Auto Protection</Text>
          <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: 2 }]}>
            Suraksha AI analyzes content automatically after permission is granted
          </Text>
        </View>
      </View>

      {/* Info Banner */}
      <View style={[styles.infoBanner, { backgroundColor: isDark ? "rgba(99,102,241,0.12)" : "#eef2ff", borderColor: "#6366f1" }]}>
        <Ionicons name="information-circle" size={16} color="#6366f1" style={{ marginTop: 1 }} />
        <Text style={[styles.infoText, { color: isDark ? "#a5b4fc" : "#4338ca" }]}>
          Only messages containing suspicious patterns are sent to the AI. Safe content is processed locally and never stored.
        </Text>
      </View>

      {/* SMS Protection */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="mail" size={14} color={colors.textSecondary} style={{ marginRight: 5 }} />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>SMS PROTECTION</Text>
        </View>
        <ToggleRow
          icon="mail-unread"
          iconColor="#22c55e"
          title="SMS Scam Scanner"
          subtitle={Platform.OS === "android" ? "Checks inbox every ~15 minutes for scam messages" : "Android only — not available on this platform"}
          settingKey="smsProtection"
          statusBadge={settings.smsProtection ? (permissions.sms ? "active" : "permission_required") : "permission_required"}
          onRequestPermission={!permissions.sms ? () => handleToggle("smsProtection", true) : undefined}
        />
        {settings.smsProtection && (
          <ToggleRow
            icon="scan"
            iconColor="#10b981"
            title="Analyze All Messages"
            subtitle="When OFF, only messages with suspicious keywords are analyzed (saves battery)"
            settingKey="smsAnalyzeAll"
            statusBadge={settings.smsProtection && permissions.sms ? "active" : "permission_required"}
          />
        )}
      </View>

      {/* Messaging Apps */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="chatbubbles" size={14} color={colors.textSecondary} style={{ marginRight: 5 }} />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>MESSAGING APP PROTECTION</Text>
        </View>

        <View style={[styles.notifNote, { backgroundColor: isDark ? "rgba(245,158,11,0.1)" : "#fffbeb", borderColor: "#f59e0b" }]}>
          <Ionicons name="alert-circle-outline" size={14} color="#f59e0b" style={{ marginTop: 1 }} />
          <Text style={[styles.notifNoteText, { color: isDark ? "#fbbf24" : "#92400e" }]}>
            Requires Notification Access permission in Android Settings. Only message preview text visible in notifications can be analyzed — full encrypted chats are never accessible.
          </Text>
        </View>

        <ToggleRow
          icon="logo-whatsapp"
          iconColor="#25D366"
          title="WhatsApp Protection"
          subtitle="Analyzes message previews visible in WhatsApp notifications"
          settingKey="whatsappProtection"
          statusBadge="permission_required"
          onRequestPermission={openNotificationAccessSettings}
        />
        <ToggleRow
          icon="paper-plane"
          iconColor="#2CA5E0"
          title="Telegram Protection"
          subtitle="Analyzes message previews visible in Telegram notifications"
          settingKey="telegramProtection"
          statusBadge="permission_required"
          onRequestPermission={openNotificationAccessSettings}
        />
        <TouchableOpacity
          style={[styles.openSettingsBtn, { borderColor: "#f59e0b" }]}
          onPress={openNotificationAccessSettings}
          activeOpacity={0.7}
        >
          <Ionicons name="settings-outline" size={14} color="#f59e0b" />
          <Text style={[styles.openSettingsText, { color: "#f59e0b" }]}>Open Notification Access Settings →</Text>
        </TouchableOpacity>
      </View>

      {/* Clipboard Monitor */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="clipboard" size={14} color={colors.textSecondary} style={{ marginRight: 5 }} />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>CLIPBOARD MONITOR</Text>
        </View>
        <ToggleRow
          icon="clipboard-outline"
          iconColor="#8b5cf6"
          title="Clipboard Scam Check"
          subtitle="When you open the app, suspicious copied text is automatically detected"
          settingKey="clipboardMonitor"
          statusBadge={settings.clipboardMonitor ? "active" : "permission_required"}
          alwaysAvailable
        />
      </View>

      {/* Call Guard */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="mic" size={14} color={colors.textSecondary} style={{ marginRight: 5 }} />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>LIVE CALL GUARD</Text>
        </View>
        <View style={[styles.notifNote, { backgroundColor: isDark ? "rgba(239,68,68,0.1)" : "#fef2f2", borderColor: "#ef4444" }]}>
          <Ionicons name="information-circle-outline" size={14} color="#ef4444" style={{ marginTop: 1 }} />
          <Text style={[styles.notifNoteText, { color: isDark ? "#fca5a5" : "#991b1b" }]}>
            Android restricts 3rd-party apps from recording active phone calls. Call Guard works by listening to your speaker — put the call on speaker and activate Guard.
          </Text>
        </View>
        <ToggleRow
          icon="shield-checkmark"
          iconColor="#ef4444"
          title="Live Call Guard"
          subtitle="Listens via microphone and alerts you if scam speech patterns are detected"
          settingKey="callGuard"
          statusBadge={settings.callGuard ? (permissions.microphone ? "active" : "permission_required") : "permission_required"}
          onRequestPermission={!permissions.microphone ? () => handleToggle("callGuard", true) : undefined}
        />
      </View>

      {/* Privacy */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="lock-closed" size={14} color={colors.textSecondary} style={{ marginRight: 5 }} />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>PRIVACY & DATA</Text>
        </View>
        <ToggleRow
          icon="time-outline"
          iconColor="#6366f1"
          title="Save Analysis History"
          subtitle="Keep a log of automatically detected threats for review"
          settingKey="saveHistory"
          statusBadge="active"
          alwaysAvailable
        />
      </View>
    </ScrollView>
  );
};

// Add alwaysAvailable to ToggleRow (redefine cleanly inline above)

const styles = StyleSheet.create({
  container: { paddingHorizontal: SPACING.md, paddingTop: SPACING.sm, paddingBottom: 100 },
  header: { flexDirection: "row", alignItems: "flex-start", marginBottom: SPACING.sm, gap: SPACING.sm },
  backBtn: { marginTop: 4, padding: 4 },
  infoBanner: { flexDirection: "row", gap: 8, padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.sm },
  infoText: { flex: 1, fontSize: 12, lineHeight: 17 },
  section: { borderRadius: RADIUS.xl, borderWidth: 1, marginBottom: SPACING.sm, overflow: "hidden" },
  sectionHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: SPACING.md, paddingTop: SPACING.md, paddingBottom: SPACING.xs },
  sectionLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  toggleRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: SPACING.md, paddingVertical: SPACING.md, borderBottomWidth: StyleSheet.hairlineWidth, gap: SPACING.sm },
  toggleIcon: { width: 36, height: 36, borderRadius: RADIUS.md, justifyContent: "center", alignItems: "center" },
  toggleTitle: { fontSize: 13, fontWeight: "700" },
  toggleSubtitle: { fontSize: 11, marginTop: 1, lineHeight: 15 },
  badge: { flexDirection: "row", alignItems: "center", gap: 3, alignSelf: "flex-start", paddingHorizontal: 6, paddingVertical: 2, borderRadius: RADIUS.sm },
  badgeText: { fontSize: 9, fontWeight: "700" },
  notifNote: { flexDirection: "row", gap: 7, marginHorizontal: SPACING.md, padding: SPACING.sm, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.xs },
  notifNoteText: { flex: 1, fontSize: 11, lineHeight: 15 },
  openSettingsBtn: { flexDirection: "row", alignItems: "center", gap: 6, margin: SPACING.md, marginTop: SPACING.xs, padding: SPACING.sm, borderRadius: RADIUS.md, borderWidth: 1, justifyContent: "center" },
  openSettingsText: { fontSize: 12, fontWeight: "700" },
});
