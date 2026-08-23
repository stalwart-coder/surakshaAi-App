import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../store/authStore';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../../theme/tokens';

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
    setLoading(true);
    const res = await loginWithEmail(email, password);
    setLoading(false);
    if (!res.success && res.error) {
      setErrorMessage(res.error);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Top Brand Header */}
      <View style={styles.header}>
        <View style={[styles.logoBadge, { backgroundColor: colors.primaryMuted, borderColor: colors.primary }]}>
          <Ionicons name="shield-checkmark" size={32} color={colors.primaryLight} />
        </View>
        <Text style={[TYPOGRAPHY.displayHero, { color: colors.text, marginTop: SPACING.md }]}>
          Suraksha AI
        </Text>
        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: SPACING.xs, textAlign: 'center' }]}>
          Secure & Intelligent Mobile Protection
        </Text>
      </View>

      {/* Login Card */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginBottom: SPACING.xs }]}>
          Welcome Back
        </Text>
        <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginBottom: SPACING.lg }]}>
          Sign in to access your scam intelligence vault
        </Text>

        {/* Error Alert */}
        {!!errorMessage && (
          <View style={[styles.errorBox, { backgroundColor: colors.dangerSurface, borderColor: colors.dangerBorder }]}>
            <Ionicons name="alert-circle" size={16} color={colors.danger} style={{ marginRight: 6 }} />
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.dangerText, flex: 1 }]}>
              {errorMessage}
            </Text>
          </View>
        )}

        {/* Email Input */}
        <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginBottom: SPACING.xs }]}>
          EMAIL ADDRESS
        </Text>
        <View style={[styles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
          <Ionicons name="mail-outline" size={18} color={colors.textMuted} style={{ marginRight: SPACING.sm }} />
          <TextInput
            value={email}
            onChangeText={(val) => {
              setEmail(val);
              setErrorMessage('');
            }}
            placeholder="e.g. name@example.com"
            placeholderTextColor={colors.inputPlaceholder}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.input, { color: colors.inputText }]}
          />
        </View>

        {/* Password Input */}
        <View style={styles.passwordLabelRow}>
          <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary }]}>
            PASSWORD
          </Text>
          <TouchableOpacity onPress={onNavigateForgotPassword}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '700' }]}>
              Forgot?
            </Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
          <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} style={{ marginRight: SPACING.sm }} />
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

        {/* Primary Login Button */}
        <TouchableOpacity
          onPress={handleLogin}
          disabled={loading || !email.trim() || !password.trim()}
          activeOpacity={0.85}
          style={[
            styles.primaryButton,
            {
              backgroundColor: colors.primary,
              opacity: loading || !email.trim() || !password.trim() ? 0.6 : 1,
            },
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <Text style={[TYPOGRAPHY.buttonPrimary, { color: '#ffffff' }]}>Sign In</Text>
              <Ionicons name="arrow-forward" size={16} color="#ffffff" />
            </>
          )}
        </TouchableOpacity>

        {/* Divider */}
        <View style={styles.dividerRow}>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginHorizontal: SPACING.md }]}>
            OR CONTINUE WITH
          </Text>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        </View>

        {/* Phone OTP Login Shortcut */}
        <TouchableOpacity
          onPress={onNavigatePhoneOTP}
          activeOpacity={0.75}
          style={[styles.secondaryButton, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}
        >
          <Ionicons name="call-outline" size={18} color={colors.primaryLight} style={{ marginRight: SPACING.sm }} />
          <Text style={[TYPOGRAPHY.buttonSecondary, { color: colors.text }]}>
            Phone Number (SMS OTP)
          </Text>
        </TouchableOpacity>
      </View>

      {/* Footer Links */}
      <View style={styles.footer}>
        <View style={styles.registerRow}>
          <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary }]}>
            New to Suraksha AI?{' '}
          </Text>
          <TouchableOpacity onPress={onNavigateRegister}>
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primaryLight, fontWeight: '800' }]}>
              Create Account
            </Text>
          </TouchableOpacity>
        </View>

        {/* Guest Mode */}
        <TouchableOpacity onPress={loginAsGuest} style={styles.guestButton}>
          <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, textDecorationLine: 'underline' }]}>
            Continue as Guest (Limited on-device mode)
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xxxl,
    paddingBottom: SPACING.xxl,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.xl,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: SPACING.lg,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.lg,
    minHeight: TOUCH_TARGET.minHeight,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: SPACING.sm,
  },
  passwordLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  eyeBtn: {
    padding: SPACING.xs,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  footer: {
    alignItems: 'center',
    marginTop: SPACING.xl,
    gap: SPACING.sm,
  },
  registerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  guestButton: {
    paddingVertical: SPACING.xs,
  },
});
