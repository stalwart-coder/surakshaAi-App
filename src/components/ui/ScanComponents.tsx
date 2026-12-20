import React from 'react';
import {
  View,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { RADIUS, SPACING } from '../../theme/tokens';
import { TYPOGRAPHY } from '../../theme/typography';
import { RiskBadgeNative } from '../native/RiskBadgeNative';
import { RiskMeterNative } from '../native/RiskMeterNative';
import { AnalysisResult } from '../../types/security';

export const ScreenContainer: React.FC<{
  children: React.ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
}> = ({ children, scroll = true, style }) => {
  const { colors } = useTheme();
  if (!scroll) {
    return (
      <View style={[styles.base, { backgroundColor: colors.background }, style]}>
        {children}
      </View>
    );
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { backgroundColor: colors.background }, style]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export const ScanInput: React.FC<{
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onPaste?: () => void;
  multiline?: boolean;
}> = ({
  value,
  onChangeText,
  placeholder = 'Paste a suspicious message here...',
  onPaste,
  multiline = true,
}) => {
  const { colors } = useTheme();
  return (
    <View>
      <View style={[styles.inputWrapper, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.inputPlaceholder}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[
            TYPOGRAPHY.bodyRegular,
            multiline ? styles.textArea : styles.singleLine,
            { color: colors.inputText },
          ]}
        />
      </View>
      <View style={styles.inputTools}>
        {onPaste ? (
          <TouchableOpacity
            onPress={onPaste}
            style={[styles.toolChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="clipboard-outline" size={14} color={colors.textSecondary} />
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Paste</Text>
          </TouchableOpacity>
        ) : <View />}
        <View style={styles.inputToolsRight}>
          {value.length > 0 && (
            <>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                {value.length} chars
              </Text>
              <TouchableOpacity
                onPress={() => onChangeText('')}
                style={[styles.toolChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Ionicons name="close-outline" size={14} color={colors.textSecondary} />
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Clear</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </View>
  );
};

export const ScanResultCard: React.FC<{ result: AnalysisResult }> = ({ result }) => {
  const { colors } = useTheme();
  const isDanger = result.riskLevel === 'CRITICAL' || result.riskLevel === 'HIGH';
  const isWarn = result.riskLevel === 'SUSPICIOUS' || result.riskLevel === 'MEDIUM';
  const isLow = result.riskLevel === 'LOW';
  const accentColor = isDanger
    ? colors.danger
    : isWarn
    ? colors.warning
    : isLow
    ? colors.primaryAccent
    : colors.success;
  const surfaceBg = isDanger
    ? colors.dangerSurface
    : isWarn
    ? colors.warningSurface
    : isLow
    ? colors.primarySoft
    : colors.successSurface;
  const borderCol = isDanger
    ? colors.dangerBorder
    : isWarn
    ? colors.warningBorder
    : isLow
    ? colors.border
    : colors.successBorder;

  return (
    <View style={[styles.resultCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.resultTop}>
        <View style={{ flex: 1, paddingRight: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>Detection Category</Text>
          <Text style={[TYPOGRAPHY.screenTitle, { fontSize: 18, lineHeight: 24, color: colors.text, marginTop: 2 }]}>
            {result.scamCategory}
          </Text>
        </View>
        <RiskBadgeNative level={result.riskLevel} size="md" />
      </View>

      <RiskMeterNative score={result.riskScore} level={result.riskLevel} />

      <View style={[styles.actionBanner, { backgroundColor: surfaceBg, borderColor: borderCol }]}>
        <Ionicons
          name={isDanger || isWarn ? 'alert-circle-outline' : 'checkmark-circle-outline'}
          size={20}
          color={accentColor}
          style={{ marginTop: 1 }}
        />
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: accentColor }]}>
            Recommended Action
          </Text>
          <Text style={[TYPOGRAPHY.subText, { color: colors.text, marginTop: 2 }]}>
            {result.immediateAction || 'No immediate danger detected. Always verify unfamiliar requests.'}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 96,
  },
  inputWrapper: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
  },
  textArea: {
    minHeight: 120,
    maxHeight: 220,
  },
  singleLine: {
    height: 44,
  },
  inputTools: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.sm,
    marginBottom: SPACING.md,
  },
  inputToolsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  resultCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  resultTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  actionBanner: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
});
