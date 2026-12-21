import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { PrimaryButton, SecondaryButton } from '../components/ui';
import {
  getInstalledUpdateMetadata,
  getLastUpdateCheckTime,
  checkAndDownloadOtaUpdate,
  applyDownloadedOtaUpdate,
} from '../services/updates/otaService';
import { API_VERSION, fetchApiMeta } from '../services/api/apiClient';

interface AppUpdatesScreenProps {
  onBack?: () => void;
}

type UpdateUiState = 'IDLE' | 'CHECKING' | 'DOWNLOADING' | 'READY' | 'UP_TO_DATE' | 'ERROR' | 'UNSUPPORTED';

export const AppUpdatesScreen: React.FC<AppUpdatesScreenProps> = () => {
  const { colors } = useTheme();
  const [meta] = useState(() => getInstalledUpdateMetadata());
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [serverMeta, setServerMeta] = useState<{ apiVersion?: string; backendVersion?: string; latestAppVersion?: string; persistent?: boolean } | null>(null);
  const [uiState, setUiState] = useState<UpdateUiState>(meta.supported ? 'IDLE' : 'UNSUPPORTED');
  const [statusMessage, setStatusMessage] = useState<string>(meta.message);

  useEffect(() => {
    getLastUpdateCheckTime().then(setLastChecked).catch(() => {});
    fetchApiMeta()
      .then((res) => {
        if (res) {
          setServerMeta({
            apiVersion: res.apiVersion,
            backendVersion: res.backendVersion,
            latestAppVersion: res.latestAppVersion,
            persistent: Boolean(res.database?.persistent),
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleCheckUpdates = async () => {
    if (uiState === 'CHECKING' || uiState === 'DOWNLOADING') return;

    setUiState('CHECKING');
    setStatusMessage('Checking for compatible updates...');

    const res = await checkAndDownloadOtaUpdate((stage) => {
      if (stage === 'CHECKING') {
        setUiState('CHECKING');
        setStatusMessage('Checking for compatible updates...');
      } else if (stage === 'DOWNLOADING') {
        setUiState('DOWNLOADING');
        setStatusMessage('Downloading update package...');
      }
    });

    if (res.checkedAt) setLastChecked(res.checkedAt);

    if (res.status === 'DOWNLOADED') {
      setUiState('READY');
      setStatusMessage(res.message);
    } else if (res.status === 'UP_TO_DATE') {
      setUiState('UP_TO_DATE');
      setStatusMessage(res.message);
    } else if (res.status === 'UNSUPPORTED') {
      setUiState('UNSUPPORTED');
      setStatusMessage(res.message);
    } else if (res.status === 'ERROR') {
      setUiState('ERROR');
      setStatusMessage(res.message);
    }
  };

  const handleRestartToApply = async () => {
    try {
      await applyDownloadedOtaUpdate();
    } catch {
      setUiState('ERROR');
      setStatusMessage('Could not restart automatically. Please close and reopen SURAKSHA AI.');
    }
  };

  const isBusy = uiState === 'CHECKING' || uiState === 'DOWNLOADING';
  const badgeColor =
    uiState === 'READY'
      ? colors.primary
      : uiState === 'UP_TO_DATE'
      ? colors.success
      : uiState === 'ERROR'
      ? colors.danger
      : colors.textSecondary;

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Status Banner */}
      <View
        style={[
          styles.bannerCard,
          {
            backgroundColor: colors.card,
            borderColor:
              uiState === 'READY'
                ? colors.primary
                : uiState === 'ERROR'
                ? colors.dangerBorder
                : uiState === 'UP_TO_DATE'
                ? colors.successBorder
                : colors.border,
          },
        ]}
      >
        <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
          {isBusy ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons
              name={
                uiState === 'READY'
                  ? 'cloud-download'
                  : uiState === 'UP_TO_DATE'
                  ? 'checkmark-circle'
                  : uiState === 'ERROR'
                  ? 'alert-circle'
                  : 'cloud-outline'
              }
              size={24}
              color={badgeColor}
            />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>
            {uiState === 'READY'
              ? 'Update ready to install'
              : uiState === 'UP_TO_DATE'
              ? 'App is up to date'
              : uiState === 'CHECKING'
              ? 'Checking for updates...'
              : uiState === 'DOWNLOADING'
              ? 'Downloading update...'
              : uiState === 'ERROR'
              ? 'Update check failed'
              : 'App Updates & Version'}
          </Text>
          <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 3 }]}>
            {statusMessage}
          </Text>
        </View>
      </View>

      {/* Primary Action */}
      <View style={{ gap: SPACING.sm, marginBottom: SPACING.md }}>
        {uiState === 'READY' ? (
          <PrimaryButton
            label="Restart to apply update"
            icon="refresh-outline"
            onPress={handleRestartToApply}
          />
        ) : (
          <PrimaryButton
            label={isBusy ? (uiState === 'DOWNLOADING' ? 'Downloading...' : 'Checking...') : 'Check for updates'}
            icon="cloud-download-outline"
            loading={isBusy}
            disabled={isBusy}
            onPress={handleCheckUpdates}
          />
        )}

        {uiState === 'READY' && (
          <SecondaryButton
            label="Check again"
            icon="sync-outline"
            onPress={handleCheckUpdates}
          />
        )}
      </View>

      {/* Installed Version Metadata */}
      <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: SPACING.sm }]}>
          Installed version details
        </Text>

        <InfoRow label="App version" value={meta.appVersion} colors={colors} />
        <InfoRow label="API version" value={serverMeta?.apiVersion || API_VERSION} colors={colors} />
        {serverMeta?.backendVersion && (
          <InfoRow label="Backend version" value={serverMeta.backendVersion} colors={colors} />
        )}
        {serverMeta?.latestAppVersion && (
          <InfoRow label="Latest release" value={serverMeta.latestAppVersion} colors={colors} />
        )}
        <InfoRow label="Native build" value={meta.nativeBuildVersion} colors={colors} />
        <InfoRow label="Runtime version" value={meta.runtimeVersion} colors={colors} />
        <InfoRow label="Update channel" value={meta.channel} colors={colors} />
        <InfoRow
          label="Source"
          value={meta.isEmbeddedLaunch ? 'Embedded release' : 'Over-the-air update'}
          colors={colors}
        />
        <InfoRow label="Current update ID" value={meta.updateId} colors={colors} mono />
        {meta.createdAt && (
          <InfoRow label="Update published" value={meta.createdAt} colors={colors} />
        )}
        <InfoRow
          label="Last checked"
          value={lastChecked || 'Never'}
          colors={colors}
          last
        />
      </View>

      {/* Honest Note */}
      <View style={[styles.noteBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} style={{ marginTop: 1 }} />
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, flex: 1 }]}>
          Compatible UI, scanner, and safety improvements are delivered over-the-air without reinstalling the APK. Changes to Android permissions or native modules require a new APK release.
        </Text>
      </View>
    </ScrollView>
  );
};

const InfoRow: React.FC<{
  label: string;
  value: string;
  colors: any;
  mono?: boolean;
  last?: boolean;
}> = ({ label, value, colors, mono, last }) => (
  <View
    style={[
      styles.infoRow,
      !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    ]}
  >
    <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary }]}>{label}</Text>
    <Text
      style={[
        mono ? TYPOGRAPHY.caption : TYPOGRAPHY.subTextMedium,
        { color: colors.text, flexShrink: 1, textAlign: 'right', maxWidth: '62%' },
      ]}
      numberOfLines={1}
      ellipsizeMode="middle"
    >
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 100,
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    marginBottom: SPACING.md,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    gap: SPACING.sm,
  },
  noteBox: {
    flexDirection: 'row',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
});
