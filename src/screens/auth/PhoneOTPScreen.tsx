import React, { useState, useEffect, useRef } from 'react';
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
import { validateIndianPhone } from '../../services/auth/authService';

interface PhoneOTPScreenProps {
  onNavigateLogin: () => void;
}

export const PhoneOTPScreen: React.FC<PhoneOTPScreenProps> = ({ onNavigateLogin }) => {
  const { sendPhoneOTP, verifyPhoneOTP } = useAuth();
  const { colors } = useTheme();

  const [phone, setPhone] = useState('');
  const [formattedPhone, setFormattedPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [countdown, setCountdown] = useState(60);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const inputRefs = useRef<Array<TextInput | null>>([]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (otpSent && countdown > 0) {
      timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [otpSent, countdown]);

  const handleSendOTP = async () => {
    setErrorMessage('');
    const validation = validateIndianPhone(phone);
    if (!validation.isValid) {
      setErrorMessage(validation.error || 'Invalid phone number');
      return;
    }

    setLoading(true);
    const res = await sendPhoneOTP(phone);
    setLoading(false);

    if (res.success) {
      setFormattedPhone(res.formattedPhone);
      setOtpSent(true);
      setCountdown(60);
    } else if (res.error) {
      setErrorMessage(res.error);
    }
  };

  const handleOtpChange = (val: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = val;
    setOtp(newOtp);
    setErrorMessage('');

    // Auto-advance
    if (val && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async () => {
    const fullOtp = otp.join('');
    if (fullOtp.length !== 6) {
      setErrorMessage('Please enter the full 6-digit verification code');
      return;
    }

    setLoading(true);
    const res = await verifyPhoneOTP(phone, fullOtp);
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
      {/* Top Nav */}
      <View style={styles.topNav}>
        <TouchableOpacity onPress={onNavigateLogin} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.textSecondary} />
          <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.textSecondary, marginLeft: 4 }]}>
            Back to Email Sign In
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.header}>
        <View style={[styles.iconBox, { backgroundColor: colors.primaryMuted, borderColor: colors.primary }]}>
          <Ionicons name="phone-portrait-outline" size={28} color={colors.primaryLight} />
        </View>
        <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text, marginTop: SPACING.md }]}>
          Instant Phone Verification
        </Text>
        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: SPACING.xs, textAlign: 'center' }]}>
          Secure passwordless sign-in via SMS OTP
        </Text>
      </View>

      {/* Auth Card */}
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

        {!otpSent ? (
          <>
            <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginBottom: SPACING.xs }]}>
              INDIAN MOBILE NUMBER
            </Text>
            <View style={[styles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
              <View style={[styles.flagBadge, { borderColor: colors.border }]}>
                <Text style={styles.flagEmoji}>🇮🇳</Text>
                <Text style={[TYPOGRAPHY.bodyBold, { color: colors.text, marginLeft: 4 }]}>+91</Text>
              </View>
              <TextInput
                value={phone}
                onChangeText={(val) => {
                  setPhone(val);
                  setErrorMessage('');
                }}
                placeholder="98200 12345"
                placeholderTextColor={colors.inputPlaceholder}
                keyboardType="phone-pad"
                maxLength={10}
                style={[styles.input, { color: colors.inputText }]}
              />
            </View>

            <TouchableOpacity
              onPress={handleSendOTP}
              disabled={loading || phone.length < 10}
              activeOpacity={0.85}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: loading || phone.length < 10 ? 0.6 : 1,
                },
              ]}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Text style={[TYPOGRAPHY.buttonPrimary, { color: '#ffffff' }]}>Send 6-Digit OTP</Text>
                  <Ionicons name="paper-plane-outline" size={16} color="#ffffff" />
                </>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginBottom: SPACING.md }]}>
              Enter the 6-digit OTP dispatched to{' '}
              <Text style={[TYPOGRAPHY.bodyBold, { color: colors.text }]}>{formattedPhone}</Text>
            </Text>

            {/* 6 Digit Boxes */}
            <View style={styles.otpBoxesRow}>
              {otp.map((digit, idx) => (
                <TextInput
                  key={idx}
                  ref={(ref) => (inputRefs.current[idx] = ref)}
                  value={digit}
                  onChangeText={(val) => handleOtpChange(val, idx)}
                  onKeyPress={(e) => handleKeyPress(e, idx)}
                  keyboardType="number-pad"
                  maxLength={1}
                  selectTextOnFocus
                  style={[
                    styles.otpBox,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: digit ? colors.primaryLight : colors.inputBorder,
                      color: colors.inputText,
                    },
                  ]}
                />
              ))}
            </View>

            <TouchableOpacity
              onPress={handleVerify}
              disabled={loading || otp.join('').length !== 6}
              activeOpacity={0.85}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: loading || otp.join('').length !== 6 ? 0.6 : 1,
                  marginTop: SPACING.lg,
                },
              ]}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Text style={[TYPOGRAPHY.buttonPrimary, { color: '#ffffff' }]}>Verify & Launch Shield</Text>
                  <Ionicons name="checkmark-circle" size={16} color="#ffffff" />
                </>
              )}
            </TouchableOpacity>

            {/* Resend OTP */}
            <View style={styles.resendRow}>
              {countdown > 0 ? (
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                  Resend code in {countdown}s
                </Text>
              ) : (
                <TouchableOpacity onPress={handleSendOTP}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '800' }]}>
                    Resend New OTP
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity onPress={() => setOtpSent(false)}>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Change Number
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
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
    justifyContent: 'center',
  },
  topNav: {
    marginBottom: SPACING.md,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  iconBox: {
    width: 58,
    height: 58,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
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
    marginBottom: SPACING.lg,
    minHeight: TOUCH_TARGET.minHeight,
  },
  flagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: SPACING.sm,
    borderRightWidth: 1,
    marginRight: SPACING.sm,
  },
  flagEmoji: {
    fontSize: 16,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'monospace',
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    gap: SPACING.xs,
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginVertical: SPACING.sm,
  },
  otpBox: {
    flex: 1,
    height: 52,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
});
