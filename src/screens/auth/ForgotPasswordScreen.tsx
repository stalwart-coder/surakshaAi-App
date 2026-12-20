import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../store/authStore';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../../theme/tokens';
import { validateEmail } from '../../services/auth/authService';
import { PrimaryButton, ErrorMessage } from '../../components/ui';

interface ForgotPasswordScreenProps {
  onNavigateLogin: () => void;
}

export const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({ onNavigateLogin }) => {
  const { resetPasswordRequest } = useAuth();
  const { colors } = useTheme();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const handleReset = async () => {
    setStatusMessage(null);
    const check = validateEmail(email);
    if (!check.isValid) {
      setStatusMessage({ type: 'error', text: check.error || 'Enter a valid email address.' });
      return;
    }

    setLoading(true);
    const res = await resetPasswordRequest(email);
    setLoading(false);

    if (res.success) {
      setStatusMessage({ type: 'success', text: res.message });
    } else {
      setStatusMessage({ type: 'error', text: res.message });
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity onPress={onNavigateLogin} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={18} color={colors.textSecondary} />
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.textSecondary, marginLeft: 6 }]}>
              Back to Sign in
            </Text>
          </TouchableOpacity>

          <View style={styles.header}>
            <View
              style={[
                styles.iconBox,
                { backgroundColor: colors.primarySoft, borderColor: colors.border },
              ]}
            >
              <Ionicons name="key-outline" size={26} color={colors.primary} />
            </View>
            <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text, marginTop: SPACING.md }]}>
              Reset password
            </Text>
            <Text
              style={[
                TYPOGRAPHY.bodyRegular,
                { color: colors.textSecondary, marginTop: SPACING.xs, textAlign: 'center' },
              ]}
            >
              Enter your registered email address to request a password recovery token.
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {statusMessage && statusMessage.type === 'error' && (
              <View style={{ marginBottom: SPACING.md }}>
                <ErrorMessage message={statusMessage.text} />
              </View>
            )}

            {statusMessage && statusMessage.type === 'success' && (
              <View
                style={[
                  styles.successBox,
                  { backgroundColor: colors.successSoft, borderColor: colors.successBorder },
                ]}
              >
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.success} />
                <Text style={[TYPOGRAPHY.subText, { color: colors.text, flex: 1 }]}>
                  {statusMessage.text}
                </Text>
              </View>
            )}

            <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: 6 }]}>
              Registered email
            </Text>
            <View
              style={[
                styles.inputContainer,
                { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
              ]}
            >
              <Ionicons name="mail-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                value={email}
                onChangeText={(val) => {
                  setEmail(val);
                  setStatusMessage(null);
                }}
                placeholder="name@example.com"
                placeholderTextColor={colors.inputPlaceholder}
                keyboardType="email-address"
                autoCapitalize="none"
                style={[styles.input, { color: colors.inputText }]}
              />
            </View>

            <View style={{ marginTop: SPACING.lg }}>
              <PrimaryButton
                label="Send recovery email"
                icon="send-outline"
                onPress={handleReset}
                loading={loading}
                disabled={!email.trim()}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    justifyContent: 'center',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: SPACING.lg,
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    height: TOUCH_TARGET.inputHeight,
    paddingHorizontal: SPACING.md,
  },
  inputIcon: {
    marginRight: SPACING.sm,
  },
  input: {
    flex: 1,
    fontSize: 15,
    height: '100%',
  },
});
