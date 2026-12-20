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
import { PrimaryButton, SecondaryButton, SurakshaLogo, ErrorMessage } from '../../components/ui';

interface LoginScreenProps {
  onNavigateRegister: () => void;
  onNavigatePhoneOTP: () => void;
  onNavigateForgotPassword: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onNavigateRegister,
  onNavigatePhoneOTP,
  onNavigateForgotPassword,
}) => {
  const { loginWithEmail, loginAsGuest } = useAuth();
  const { colors } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleLogin = async () => {
    setErrorMessage('');
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Enter both your email address and password.');
      return;
    }

    setLoading(true);
    const res = await loginWithEmail(email, password);
    setLoading(false);

    if (!res.success && res.error) {
      setErrorMessage(res.error);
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
          <View style={styles.brandHeader}>
            <SurakshaLogo size={52} />
            <Text style={[TYPOGRAPHY.heroTitle, { color: colors.text, marginTop: SPACING.md }]}>
              Sign in to Suraksha AI
            </Text>
            <Text
              style={[
                TYPOGRAPHY.bodyRegular,
                { color: colors.textSecondary, marginTop: SPACING.xs, textAlign: 'center' },
              ]}
            >
              Sign in to sync your Evidence Vault and Family Circle, or scan offline as a guest.
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {!!errorMessage && (
              <View style={{ marginBottom: SPACING.md }}>
                <ErrorMessage message={errorMessage} />
              </View>
            )}

            <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: 6 }]}>
              Email address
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
                  setErrorMessage('');
                }}
                placeholder="name@example.com"
                placeholderTextColor={colors.inputPlaceholder}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, { color: colors.inputText }]}
              />
            </View>

            <View style={styles.labelRow}>
              <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary }]}>Password</Text>
              <TouchableOpacity onPress={onNavigateForgotPassword}>
                <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>
                  Forgot password?
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.inputContainer,
                { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color={colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                value={password}
                onChangeText={(val) => {
                  setPassword(val);
                  setErrorMessage('');
                }}
                placeholder="Enter your password"
                placeholderTextColor={colors.inputPlaceholder}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                style={[styles.input, { color: colors.inputText }]}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
            </View>

            <View style={{ marginTop: SPACING.lg }}>
              <PrimaryButton
                label="Sign in"
                icon="arrow-forward"
                onPress={handleLogin}
                loading={loading}
                disabled={!email.trim() || !password.trim()}
              />
            </View>

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginHorizontal: SPACING.sm }]}>
                Or
              </Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            <SecondaryButton
              label="Sign in with phone OTP"
              icon="phone-portrait-outline"
              onPress={onNavigatePhoneOTP}
            />
          </View>

          <View style={styles.bottomActions}>
            <View style={styles.footerRow}>
              <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary }]}>
                Don't have an account?{' '}
              </Text>
              <TouchableOpacity onPress={onNavigateRegister}>
                <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>Create account</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={loginAsGuest} style={styles.guestBtn}>
              <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.textSecondary }]}>
                Continue without account (offline scanner only)
              </Text>
            </TouchableOpacity>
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
    paddingVertical: SPACING.xl,
    justifyContent: 'center',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  card: {
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.md,
    marginBottom: 6,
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
  eyeBtn: {
    padding: 6,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  bottomActions: {
    marginTop: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.md,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  guestBtn: {
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
});
