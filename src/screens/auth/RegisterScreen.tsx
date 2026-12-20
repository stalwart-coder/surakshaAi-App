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
import { evaluatePasswordStrength, validateEmail } from '../../services/auth/authService';
import { PrimaryButton, ErrorMessage, SurakshaLogo } from '../../components/ui';

interface RegisterScreenProps {
  onNavigateLogin: () => void;
}

export const RegisterScreen: React.FC<RegisterScreenProps> = ({ onNavigateLogin }) => {
  const { registerWithEmail } = useAuth();
  const { colors } = useTheme();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const passwordStrength = evaluatePasswordStrength(password);
  const emailValidation = email ? validateEmail(email) : { isValid: true };

  const handleRegister = async () => {
    setErrorMessage('');
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    if (passwordStrength.score < 2) {
      setErrorMessage('Use at least 8 characters with uppercase letters and numbers.');
      return;
    }

    setLoading(true);
    const res = await registerWithEmail(name, email, password);
    setLoading(false);
    if (!res.success && res.error) {
      setErrorMessage(res.error);
    }
  };

  const getStrengthColor = () => {
    switch (passwordStrength.label) {
      case 'Strong':
        return colors.success;
      case 'Good':
        return colors.primary;
      case 'Fair':
        return colors.warning;
      default:
        return colors.danger;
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
            <SurakshaLogo size={42} />
            <Text style={[TYPOGRAPHY.heroTitle, { color: colors.text, marginTop: SPACING.md }]}>
              Create an account
            </Text>
            <Text
              style={[
                TYPOGRAPHY.bodyRegular,
                { color: colors.textSecondary, marginTop: SPACING.xs, textAlign: 'center' },
              ]}
            >
              Back up your Evidence Vault and enable Family Circle protection.
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {!!errorMessage && (
              <View style={{ marginBottom: SPACING.md }}>
                <ErrorMessage message={errorMessage} />
              </View>
            )}

            <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: 6 }]}>
              Full name
            </Text>
            <View
              style={[
                styles.inputContainer,
                { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
              ]}
            >
              <Ionicons name="person-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                value={name}
                onChangeText={(val) => {
                  setName(val);
                  setErrorMessage('');
                }}
                placeholder="Enter your name"
                placeholderTextColor={colors.inputPlaceholder}
                style={[styles.input, { color: colors.inputText }]}
              />
            </View>

            <Text
              style={[
                TYPOGRAPHY.label,
                { color: colors.textSecondary, marginTop: SPACING.md, marginBottom: 6 },
              ]}
            >
              Email address
            </Text>
            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: !emailValidation.isValid ? colors.danger : colors.inputBorder,
                },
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
              {email.length > 0 && (
                <Ionicons
                  name={emailValidation.isValid ? 'checkmark-circle-outline' : 'close-circle-outline'}
                  size={18}
                  color={emailValidation.isValid ? colors.success : colors.danger}
                />
              )}
            </View>

            <Text
              style={[
                TYPOGRAPHY.label,
                { color: colors.textSecondary, marginTop: SPACING.md, marginBottom: 6 },
              ]}
            >
              Password
            </Text>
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
                placeholder="Minimum 8 characters"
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

            {password.length > 0 && (
              <View style={styles.strengthBox}>
                <View style={styles.strengthHeader}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>Password strength</Text>
                  <Text style={[TYPOGRAPHY.caption, { color: getStrengthColor() }]}>
                    {passwordStrength.label}
                  </Text>
                </View>
                <View style={[styles.strengthTrack, { backgroundColor: colors.surfaceMuted }]}>
                  <View
                    style={[
                      styles.strengthFill,
                      {
                        width: `${(passwordStrength.score / 4) * 100}%`,
                        backgroundColor: getStrengthColor(),
                      },
                    ]}
                  />
                </View>
              </View>
            )}

            <Text
              style={[
                TYPOGRAPHY.label,
                { color: colors.textSecondary, marginTop: SPACING.md, marginBottom: 6 },
              ]}
            >
              Confirm password
            </Text>
            <View
              style={[
                styles.inputContainer,
                { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
              ]}
            >
              <Ionicons name="shield-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                value={confirmPassword}
                onChangeText={(val) => {
                  setConfirmPassword(val);
                  setErrorMessage('');
                }}
                placeholder="Re-enter your password"
                placeholderTextColor={colors.inputPlaceholder}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                style={[styles.input, { color: colors.inputText }]}
              />
              {confirmPassword.length > 0 && (
                <Ionicons
                  name={password === confirmPassword ? 'checkmark-circle-outline' : 'close-circle-outline'}
                  size={18}
                  color={password === confirmPassword ? colors.success : colors.danger}
                />
              )}
            </View>

            <View style={{ marginTop: SPACING.lg }}>
              <PrimaryButton
                label="Create account"
                icon="checkmark-circle-outline"
                onPress={handleRegister}
                loading={loading}
                disabled={!name.trim() || !email.trim() || !password.trim()}
              />
            </View>
          </View>

          <View style={styles.footerRow}>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary }]}>
              Already have an account?{' '}
            </Text>
            <TouchableOpacity onPress={onNavigateLogin}>
              <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>Sign in</Text>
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
    paddingVertical: SPACING.lg,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: SPACING.md,
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  card: {
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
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
  strengthBox: {
    marginTop: SPACING.sm,
  },
  strengthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  strengthTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  strengthFill: {
    height: '100%',
    borderRadius: 2,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
});
