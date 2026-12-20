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
import {
  isNotificationAccessGranted,
  openNotificationAccessSettings,
  syncAutoProtectionSettings,
} from "../services/native/notificationListenerModule";
import {
  getRealProtectionSnapshot,
  ProtectionSnapshot,
  subscribeProtectionRefresh,
} from "../services/monitoring/protectionStatusService";
import { checkBackendHealth } from "../services/api/apiClient";
import { useAuth } from "../store/authStore";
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
  smsProtection: true,
  smsAnalyzeAll: false,
  whatsappProtection: true,
  telegramProtection: true,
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
  onOpenDiagnostics?: () => void;
}

type StatusBadge = "active" | "permission_required" | "unavailable";

const STATUS_CONFIG: Record<StatusBadge, { label: string; icon: string; color: string }> = {
  active: { label: "Active", icon: "checkmark-circle", color: "#22c55e" },
  permission_required: { label: "Permission Required", icon: "alert-circle", color: "#f59e0b" },
  unavailable: { label: "Not Available", icon: "close-circle", color: "#ef4444" },
};

export const AutoProtectionScreen: React.FC<AutoProtectionScreenProps> = ({
  onBack,
  onOpenDiagnostics,
}) => {
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const [settings, setSettings] = useState<AutoProtectionSettings>(DEFAULT_SETTINGS);
  const [permissions, setPermissions] = useState<PermissionStatus>({
    sms: false,
    microphone: false,
    notifications: false,
  });
  const [snapshot, setSnapshot] = useState<ProtectionSnapshot | null>(null);
  const [cloudOnline, setCloudOnline] = useState<boolean | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadState = useCallback(async () => {
    const saved = await surakshaStorage.getItem<AutoProtectionSettings>(STORAGE_KEYS.AUTO_SETTINGS);
    if (saved) setSettings(saved);

    const [smsPerm, micPerm, notifPerm, snap, healthOk] = await Promise.all([
      checkSmsPermission(),
      checkMicrophonePermission(),
      isNotificationAccessGranted(),
      getRealProtectionSnapshot(),
      checkBackendHealth(),
    ]);

    setPermissions({ sms: smsPerm, microphone: micPerm, notifications: notifPerm });
    setSnapshot(snap);
    setCloudOnline(healthOk);

    await syncAutoProtectionSettings(saved || DEFAULT_SETTINGS);
  }, []);

  useEffect(() => {
    loadState();
    return subscribeProtectionRefresh(loadState);
  }, [loadState]);

  const saveSettings = async (updated: AutoProtectionSettings) => {
    setSettings(updated);
    await surakshaStorage.setItem(STORAGE_KEYS.AUTO_SETTINGS, updated);
    await syncAutoProtectionSettings(updated);
  };

  const handleToggle = async (key: keyof AutoProtectionSettings, value: boolean) => {
    if (key === "smsProtection" && value) {
      if (!permissions.sms) {
        const granted = await requestSmsPermission();
        if (!granted) {
          Alert.alert(
            "SMS Permission Required",
            "Suraksha AI needs SMS permission to automatically inspect inbox scam messages. Go to Settings → Permissions → SMS.",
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
            "Live Call Guard needs microphone access to analyze speech for extortion tactics.",
            [{ text: "OK" }]
          );
          return;
        }
        setPermissions((p) => ({ ...p, microphone: true }));
      }
    }

    if ((key === "whatsappProtection" || key === "telegramProtection") && value) {
      if (!permissions.notifications) {
        Alert.alert(
          "Notification Access Required",
          "To analyze WhatsApp and Telegram messages automatically in the background, Suraksha AI needs Android Notification Access.\n\nTap 'Open Settings', find 'Suraksha AI', and turn it ON.",
          [
            { text: "Not Now", style: "cancel" },
            {
              text: "Open Settings",
              onPress: async () => {
                await openNotificationAccessSettings();
              },
            },
          ]
        );
      }
    }

    const updated = { ...settings, [key]: value };
    await saveSettings(updated);
  };

  const handleOpenNotifSettings = async () => {
    await openNotificationAccessSettings();
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadState();
    setRefreshing(false);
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
          <TouchableOpacity onPress={onBack} style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="arrow-back" size={16} color={colors.text} />
          </TouchableOpacity>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Protection Status</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
            Live device screening &amp; background permissions
          </Text>
        </View>
        {__DEV__ && onOpenDiagnostics && (
          <TouchableOpacity onPress={onOpenDiagnostics} style={[styles.diagHeaderBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="code-working" size={16} color={colors.primaryLight} />
            <Text style={[styles.diagHeaderBtnText, { color: colors.primaryLight }]}>Diag</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Honest 6-State Device Protection Banner */}
      <View
        style={[
          styles.permBanner,
          {
            backgroundColor:
              snapshot?.state === "ACTIVE_OPERATING"
                ? "rgba(34,197,94,0.1)"
                : snapshot?.state === "ERROR"
                ? "rgba(239,68,68,0.1)"
                : "rgba(245,158,11,0.12)",
            borderColor:
              snapshot?.state === "ACTIVE_OPERATING"
                ? "#22c55e"
                : snapshot?.state === "ERROR"
                ? "#ef4444"
                : "#f59e0b",
          },
        ]}
      >
        <Ionicons
          name={
            snapshot?.state === "ACTIVE_OPERATING"
              ? "checkmark-circle"
              : snapshot?.state === "ERROR"
              ? "close-circle"
              : "alert-circle"
          }
          size={20}
          color={
            snapshot?.state === "ACTIVE_OPERATING"
              ? "#22c55e"
              : snapshot?.state === "ERROR"
              ? "#ef4444"
              : "#f59e0b"
          }
        />
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.permBannerTitle,
              {
                color:
                  snapshot?.state === "ACTIVE_OPERATING"
                    ? "#22c55e"
                    : snapshot?.state === "ERROR"
                    ? "#ef4444"
                    : "#f59e0b",
              },
            ]}
          >
            {snapshot?.headline || "Checking protection status..."}
          </Text>
          <Text style={[styles.permBannerDesc, { color: colors.text }]}>
            {snapshot?.description || "Verifying Android permissions and background service..."}
          </Text>
          <Text style={[styles.permBannerDesc, { color: colors.textMuted, marginTop: 4 }]}>
            Cloud service: {cloudOnline === true ? "Connected" : cloudOnline === false ? "Offline" : "Checking"} · Account: {user?.authMethod === "GUEST" ? "Guest Mode" : user?.email || "Signed In"}
            {snapshot?.lastScanTimestamp ? ` · Last check: ${new Date(snapshot.lastScanTimestamp).toLocaleTimeString()}` : ""}
          </Text>
        </View>
      </View>

      {/* Messaging Apps Protection Section */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="chatbubbles" size={14} color={colors.textSecondary} style={{ marginRight: 5 }} />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Messaging apps</Text>
        </View>

        <ToggleRow
          icon="logo-whatsapp"
          iconColor="#25D366"
          title="WhatsApp Protection"
          subtitle="Analyzes incoming message notification previews in background"
          settingKey="whatsappProtection"
          statusBadge={settings.whatsappProtection ? (permissions.notifications ? "active" : "permission_required") : "permission_required"}
          onRequestPermission={!permissions.notifications ? handleOpenNotifSettings : undefined}
        />

        <ToggleRow
          icon="paper-plane"
          iconColor="#2CA5E0"
          title="Telegram Protection"
          subtitle="Analyzes incoming Telegram message notification previews in background"
          settingKey="telegramProtection"
          statusBadge={settings.telegramProtection ? (permissions.notifications ? "active" : "permission_required") : "permission_required"}
          onRequestPermission={!permissions.notifications ? handleOpenNotifSettings : undefined}
        />

        {!permissions.notifications && (
          <TouchableOpacity
            style={[styles.openSettingsBtn, { borderColor: "#f59e0b", backgroundColor: "rgba(245,158,11,0.08)" }]}
            onPress={handleOpenNotifSettings}
            activeOpacity={0.7}
          >
            <Ionicons name="settings" size={14} color="#f59e0b" />
            <Text style={[styles.openSettingsText, { color: "#f59e0b" }]}>Enable Notification Access in Android Settings →</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* SMS Protection Section */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="mail" size={14} color={colors.textSecondary} style={{ marginRight: 5 }} />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>SMS screening</Text>
        </View>
        <ToggleRow
          icon="mail-unread"
          iconColor="#22c55e"
          title="SMS Scam Scanner"
          subtitle={Platform.OS === "android" ? "Checks incoming SMS inbox for banking & KYC scams" : "Android only"}
          settingKey="smsProtection"
          statusBadge={settings.smsProtection ? (permissions.sms ? "active" : "permission_required") : "permission_required"}
          onRequestPermission={!permissions.sms ? () => handleToggle("smsProtection", true) : undefined}
        />
        {settings.smsProtection && (
          <ToggleRow
            icon="scan"
            iconColor="#10b981"
            title="Analyze All Notifications"
            subtitle="When OFF, local pre-filter only analyzes suspicious messages (saves battery)"
            settingKey="smsAnalyzeAll"
            statusBadge="active"
          />
        )}
      </View>

      {/* Clipboard Monitor Section */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="clipboard" size={14} color={colors.textSecondary} style={{ marginRight: 5 }} />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Clipboard checks</Text>
        </View>
        <ToggleRow
          icon="clipboard-outline"
          iconColor="#8b5cf6"
          title="Clipboard Scam Check"
          subtitle="Checks copied text when you open the app"
          settingKey="clipboardMonitor"
          statusBadge={settings.clipboardMonitor ? "active" : "permission_required"}
        />
      </View>

      {/* Privacy Section */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="lock-closed" size={14} color={colors.textSecondary} style={{ marginRight: 5 }} />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>PRIVACY &amp; HISTORY</Text>
        </View>
        <ToggleRow
          icon="time-outline"
          iconColor="#6366f1"
          title="Save Detected Threat Records"
          subtitle="Keep detected threat dossiers in your local Alerts history"
          settingKey="saveHistory"
          statusBadge="active"
        />
      </View>

      {/* Limitations Disclaimer */}
      <View style={[styles.disclaimerBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="shield-outline" size={14} color={colors.textMuted} style={{ marginTop: 1 }} />
        <Text style={[styles.disclaimerText, { color: colors.textMuted }]}>
          Suraksha AI only analyzes notification content exposed by Android. Encrypted private chats, muted chats, and hidden previews cannot and will not be accessed.
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { paddingHorizontal: SPACING.md, paddingTop: SPACING.xs, paddingBottom: 110 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: SPACING.sm, gap: SPACING.sm },
  backBtn: { padding: 8, borderRadius: RADIUS.md, borderWidth: 1 },
  diagHeaderBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.md, borderWidth: 1 },
  diagHeaderBtnText: { fontSize: 11, fontWeight: "800" },
  permBanner: { flexDirection: "row", gap: 10, padding: SPACING.md, borderRadius: RADIUS.lg, borderWidth: 1.5, marginBottom: SPACING.sm },
  permBannerTitle: { fontSize: 13, fontWeight: "800", marginBottom: 2 },
  permBannerDesc: { fontSize: 11, lineHeight: 16 },
  section: { borderRadius: RADIUS.xl, borderWidth: 1, marginBottom: SPACING.sm, overflow: "hidden" },
  sectionHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: SPACING.md, paddingTop: SPACING.md, paddingBottom: SPACING.xs },
  sectionLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  toggleRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: SPACING.md, paddingVertical: SPACING.md, borderBottomWidth: StyleSheet.hairlineWidth, gap: SPACING.sm },
  toggleIcon: { width: 36, height: 36, borderRadius: RADIUS.md, justifyContent: "center", alignItems: "center" },
  toggleTitle: { fontSize: 13, fontWeight: "700" },
  toggleSubtitle: { fontSize: 11, marginTop: 1, lineHeight: 15 },
  badge: { flexDirection: "row", alignItems: "center", gap: 3, alignSelf: "flex-start", paddingHorizontal: 6, paddingVertical: 2, borderRadius: RADIUS.sm },
  badgeText: { fontSize: 9, fontWeight: "700" },
  openSettingsBtn: { flexDirection: "row", alignItems: "center", gap: 6, margin: SPACING.md, marginTop: SPACING.xs, padding: SPACING.sm, borderRadius: RADIUS.md, borderWidth: 1, justifyContent: "center" },
  openSettingsText: { fontSize: 11, fontWeight: "800" },
  disclaimerBox: { flexDirection: "row", gap: 8, padding: SPACING.md, borderRadius: RADIUS.lg, borderWidth: 1, marginTop: SPACING.xs },
  disclaimerText: { flex: 1, fontSize: 10, lineHeight: 15 },
});
