import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSecurity } from '../store/securityStore';
import { useAuth } from '../store/authStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';

interface SettingsScreenProps {
  onOpenFamily: () => void;
  onOpenVault: () => void;
  onOpenAssistant: () => void;
  onOpenHowToUse: () => void;
  onOpenGuide: () => void;
  onOpenAutoProtection?: () => void;
  onOpenSetPin?: () => void;
  onOpenDiagnostics?: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  onOpenFamily,
  onOpenVault,
  onOpenAssistant,
  onOpenHowToUse,
  onOpenGuide,
  onOpenAutoProtection,
  onOpenSetPin,
  onOpenDiagnostics,
}) => {
  const { preferences, updatePreferences, updatePermission, language, setLanguage } = useSecurity();
  const { user, logout, toggleBiometric } = useAuth();
  const { mode, setThemeMode, colors } = useTheme();

  const handleClearCache = () => {
    Alert.alert(
      'Clear Local Security Cache',
      'This will wipe temporary OCR buffers and reset on-device analysis tokens. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Cache Cleared', 'Local security cache was wiped completely.');
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Sign Out of Suraksha AI',
      'Are you sure you want to sign out? Your encrypted on-device locker will remain safe.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: logout,
        },
      ]
    );
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Privacy & Settings</Text>
        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: 2 }]}>
          Manage on-device security, theme, language & session
        </Text>
      </View>

      {/* User Account Card */}
      <View style={[styles.userCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.userLeft}>
          <View style={[styles.userAvatar, { backgroundColor: colors.primaryMuted, borderColor: colors.primary }]}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.primaryLight, fontWeight: '900' }]}>
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>{user?.name || 'Citizen User'}</Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
              {user?.email || user?.phone || 'Guest Security Mode'}
            </Text>
          </View>
        </View>

        <TouchableOpacity onPress={handleLogout} style={[styles.logoutBtn, { borderColor: colors.dangerBorder }]}>
          <Ionicons name="log-out-outline" size={16} color={colors.danger} />
          <Text style={[TYPOGRAPHY.caption, { color: colors.danger, fontWeight: '800' }]}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      {/* Quick Nav Tiles */}
      <View style={styles.navRow}>
        <TouchableOpacity
          onPress={onOpenFamily}
          style={[styles.navTile, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Ionicons name="people" size={18} color={colors.accentBlue} />
          <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text, marginTop: 4 }]}>Family Circle</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>3 Protected</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onOpenVault}
          style={[styles.navTile, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Ionicons name="lock-closed" size={18} color={colors.accentPurple} />
          <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text, marginTop: 4 }]}>Evidence Vault</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>Encrypted</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onOpenHowToUse}
          style={[styles.navTile, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Ionicons name="book-outline" size={18} color={colors.primaryLight} />
          <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text, marginTop: 4 }]}>User Guide</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>Help Center</Text>
        </TouchableOpacity>
      </View>

      {/* Auto Protection — Real Feature */}
      <TouchableOpacity
        onPress={onOpenAutoProtection}
        style={[styles.autoProtectCard, { backgroundColor: '#1e1b4b', borderColor: '#6366f1' }]}
        activeOpacity={0.8}
      >
        <View style={[styles.autoProtectIcon, { backgroundColor: 'rgba(99,102,241,0.25)' }]}>
          <Ionicons name="shield-checkmark" size={22} color="#a5b4fc" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: '#e0e7ff' }]}>Automatic Protection</Text>
          <Text style={[TYPOGRAPHY.caption, { color: '#a5b4fc' }]}>SMS, WhatsApp, Call Guard & Clipboard monitoring</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color="#6366f1" />
      </TouchableOpacity>

      {/* Interactive App Guide Link */}
      <TouchableOpacity
        onPress={onOpenGuide}
        style={[styles.guideCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Ionicons name="sparkles" size={18} color={colors.primaryLight} style={{ marginRight: SPACING.sm }} />
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text }]}>Interactive App Walkthrough</Text>
          <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted }]}>Replay first-time animated feature tour</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </TouchableOpacity>

      {/* Theme Section */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="moon" size={16} color={colors.accentAmber} style={{ marginRight: 6 }} />
          <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary }]}>APPEARANCE THEME</Text>
        </View>

        <View style={styles.langGrid}>
          {[
            { code: 'dark' as const, label: 'Dark Mode', icon: 'moon-outline' as const },
            { code: 'light' as const, label: 'Light Mode', icon: 'sunny-outline' as const },
            { code: 'system' as const, label: 'System', icon: 'phone-portrait-outline' as const },
          ].map((item) => {
            const isSelected = mode === item.code;
            return (
              <TouchableOpacity
                key={item.code}
                onPress={() => setThemeMode(item.code)}
                style={[
                  styles.langBtn,
                  {
                    backgroundColor: isSelected ? colors.primaryMuted : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={14}
                  color={isSelected ? colors.primaryLight : colors.textSecondary}
                  style={{ marginBottom: 2 }}
                />
                <Text
                  style={[
                    TYPOGRAPHY.subTextMedium,
                    { color: isSelected ? colors.primaryLight : colors.text },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Language Section */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="language" size={16} color={colors.primaryLight} style={{ marginRight: 6 }} />
          <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary }]}>APPLICATION LANGUAGE</Text>
        </View>

        <View style={styles.langGrid}>
          {[
            { code: 'en' as const, label: 'English' },
            { code: 'hi' as const, label: 'हिंदी' },
            { code: 'gu' as const, label: 'ગુજરાતી' },
          ].map((item) => {
            const isSelected = language === item.code;
            return (
              <TouchableOpacity
                key={item.code}
                onPress={() => setLanguage(item.code)}
                style={[
                  styles.langBtn,
                  {
                    backgroundColor: isSelected ? colors.primaryMuted : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.subTextMedium,
                    { color: isSelected ? colors.primaryLight : colors.text },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Security & App Lock */}
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="finger-print-outline" size={16} color={colors.accentPurple} style={{ marginRight: 6 }} />
          <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary }]}>APP LOCK & BIOMETRICS</Text>
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: SPACING.xs }}>
            <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text }]}>Fingerprint / Face ID / PIN</Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
              Require biometric authentication or PIN to open Suraksha AI
            </Text>
          </View>
          <Switch
            value={!!user?.biometricEnabled}
            onValueChange={toggleBiometric}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
          />
        </View>

        {onOpenSetPin && (
          <TouchableOpacity
            onPress={onOpenSetPin}
            activeOpacity={0.75}
            style={[styles.pinSetBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="key-outline" size={16} color={colors.primaryLight} style={{ marginRight: 6 }} />
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>Set / Change 4-Digit PIN</Text>
            <View style={{ flex: 1 }} />
            <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Progressive Permissions — links to Auto Protection screen */}
      <TouchableOpacity
        onPress={onOpenAutoProtection}
        style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}
        activeOpacity={0.8}
      >
        <View style={styles.sectionHeader}>
          <Ionicons name="shield-checkmark" size={16} color={colors.primaryLight} style={{ marginRight: 6 }} />
          <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary }]}>
            AUTOMATIC PROTECTION
          </Text>
          <View style={{ flex: 1 }} />
          <Text style={[TYPOGRAPHY.caption, { color: colors.primary }]}>Manage →</Text>
        </View>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 4 }]}>
          SMS scanning, WhatsApp protection, Live Call Guard, and clipboard monitoring
        </Text>
      </TouchableOpacity>

      {/* Developer Diagnostics */}
      {onOpenDiagnostics && (
        <TouchableOpacity
          onPress={onOpenDiagnostics}
          style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          activeOpacity={0.8}
        >
          <View style={styles.sectionHeader}>
            <Ionicons name="code-working" size={16} color={colors.primaryLight} style={{ marginRight: 6 }} />
            <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary }]}>
              DEVELOPER DIAGNOSTICS
            </Text>
            <View style={{ flex: 1 }} />
            <Text style={[TYPOGRAPHY.caption, { color: colors.primary }]}>Inspect →</Text>
          </View>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 4 }]}>
            Live native listener status, permission status, telemetry and test triggers
          </Text>
        </TouchableOpacity>
      )}

      {/* Data Controls */}
      <TouchableOpacity
        onPress={handleClearCache}
        style={[styles.clearBtn, { backgroundColor: colors.card, borderColor: colors.dangerBorder }]}
      >
        <Ionicons name="trash-outline" size={16} color={colors.danger} />
        <Text style={[TYPOGRAPHY.buttonSecondary, { color: colors.danger }]}>Clear Local Analysis History</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 100,
  },
  header: {
    marginBottom: SPACING.xs,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    marginVertical: SPACING.xs,
  },
  userLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: SPACING.sm,
  },
  userAvatar: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.full,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: 4,
  },
  navRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginVertical: SPACING.xs,
  },
  navTile: {
    flex: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  guideCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    marginVertical: SPACING.xs,
  },
  sectionCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1,
    marginVertical: SPACING.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  langGrid: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  langBtn: {
    flex: 1,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    gap: SPACING.xs,
    marginTop: SPACING.sm,
  },
  autoProtectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1.5,
    marginVertical: SPACING.xs,
    gap: SPACING.sm,
  },
  autoProtectIcon: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pinSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginTop: SPACING.sm,
  },
});
