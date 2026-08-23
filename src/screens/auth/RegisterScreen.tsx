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
import { evaluatePasswordStrength, validateEmail } from '../../services/auth/authService';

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
      setErrorMessage('Passwords do not match');
      return;
    }
    if (passwordStrength.score < 2) {
      setErrorMessage('Please create a stronger password (minimum 8 chars, uppercase, and numbers)');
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
        return colors.accentBlue;
      case 'Fair':
        return colors.warning;
      default:
        return colors.danger;
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Top Header */}
      <View style={styles.topNav}>
        <TouchableOpacity onPress={onNavigateLogin} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.textSecondary} />
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.textSecondary, marginLeft: 4 }]}>
            Back to Sign In
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.header}>
        <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>
          Create Suraksha Account
        </Text>
        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: SPACING.xs }]}>
          Protect your digital life with on-device AI intelligence
        </Text>
      </View>

      {/* Register Card */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {/* Error Alert */}
        {!!errorMessage && (
          <View style={[styles.errorBox, { backgroundColor: colors.dangerSurface, borderColor: colors.dangerBorder }]}>
            <Ionicons name="alert-circle" size={16} color={colors.danger} style={{ marginRight: 6 }} />
            <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.dangerText, flex: 1 }]}>
              {errorMessage}
            </Text>
          </View>
        )}

        {/* Full Name */}
        <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginBottom: SPACING.xs }]}>
          FULL NAME
        </Text>
        <View style={[styles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
          <Ionicons name="person-outline" size={18} color={colors.textMuted} style={{ marginRight: SPACING.sm }} />
          <TextInput
            value={name}
            onChangeText={(val) => {
              setName(val);
              setErrorMessage('');
            }}
            placeholder="e.g. Rahul Sharma"
            placeholderTextColor={colors.inputPlaceholder}
            style={[styles.input, { color: colors.inputText }]}
          />
        </View>

        {/* Email */}
        <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginBottom: SPACING.xs }]}>
          EMAIL ADDRESS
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
          <Ionicons name="mail-outline" size={18} color={colors.textMuted} style={{ marginRight: SPACING.sm }} />
          <TextInput
            value={email}
            onChangeText={(val) => {
              setEmail(val);
              setErrorMessage('');
            }}
            placeholder="e.g. rahul@example.com"
            placeholderTextColor={colors.inputPlaceholder}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.input, { color: colors.inputText }]}
          />
          {email.length > 0 && (
            <Ionicons
              name={emailValidation.isValid ? 'checkmark-circle' : 'close-circle'}
              size={18}
              color={emailValidation.isValid ? colors.success : colors.danger}
            />
          )}
        </View>

        {/* Password */}
        <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginBottom: SPACING.xs }]}>
          PASSWORD (MIN. 8 CHARS)
        </Text>
        <View style={[styles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
          <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} style={{ marginRight: SPACING.sm }} />
          <TextInput
            value={password}
            onChangeText={(val) => {
              setPassword(val);
              setErrorMessage('');
            }}
            placeholder="Create strong password"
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

        {/* Password Strength Meter */}
        {password.length > 0 && (
          <View style={styles.strengthBox}>
            <View style={styles.strengthHeader}>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>STRENGTH:</Text>
              <Text style={[TYPOGRAPHY.caption, { color: getStrengthColor(), fontWeight: '800' }]}>
                {passwordStrength.label.toUpperCase()}
              </Text>
            </View>
            <View style={[styles.strengthTrack, { backgroundColor: colors.surface }]}>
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

        {/* Confirm Password */}
        <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginBottom: SPACING.xs, marginTop: SPACING.sm }]}>
          CONFIRM PASSWORD
        </Text>
        <View style={[styles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
          <Ionicons name="shield-outline" size={18} color={colors.textMuted} style={{ marginRight: SPACING.sm }} />
          <TextInput
            value={confirmPassword}
            onChangeText={(val) => {
              setConfirmPassword(val);
              setErrorMessage('');
            }}
            placeholder="Re-enter password"
            placeholderTextColor={colors.inputPlaceholder}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            style={[styles.input, { color: colors.inputText }]}
          />
          {confirmPassword.length > 0 && (
            <Ionicons
              name={password === confirmPassword ? 'checkmark-circle' : 'close-circle'}
              size={18}
              color={password === confirmPassword ? colors.success : colors.danger}
            />
          )}
        </View>

        {/* Register Button */}
        <TouchableOpacity
          onPress={handleRegister}
          disabled={loading || !name.trim() || !email.trim() || !password.trim()}
          activeOpacity={0.85}
          style={[
            styles.primaryButton,
            {
              backgroundColor: colors.primary,
              opacity: loading || !name.trim() || !email.trim() || !password.trim() ? 0.6 : 1,
            },
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <Text style={[TYPOGRAPHY.buttonPrimary, { color: '#ffffff' }]}>Create Protected Account</Text>
              <Ionicons name="shield-checkmark" size={16} color="#ffffff" />
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary }]}>
          Already registered?{' '}
        </Text>
        <TouchableOpacity onPress={onNavigateLogin}>
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primaryLight, fontWeight: '800' }]}>
            Sign In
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
    paddingTop: SPACING.xxl,
    paddingBottom: SPACING.xxl,
  },
  topNav: {
    marginBottom: SPACING.md,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  header: {
    marginBottom: SPACING.lg,
  },
  card: {
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    elevation: 3,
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
    marginBottom: SPACING.md,
    minHeight: TOUCH_TARGET.minHeight,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: SPACING.sm,
  },
  eyeBtn: {
    padding: SPACING.xs,
  },
  strengthBox: {
    marginBottom: SPACING.xs,
  },
  strengthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  strengthTrack: {
    height: 4,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  strengthFill: {
    height: '100%',
    borderRadius: RADIUS.full,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    gap: SPACING.xs,
    marginTop: SPACING.md,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.xl,
  },
});
