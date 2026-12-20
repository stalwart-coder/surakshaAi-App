import React, { useState, useEffect, useRef } from 'react';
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
import { validateIndianPhone } from '../../services/auth/authService';
import { PrimaryButton, ErrorMessage } from '../../components/ui';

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
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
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
      setErrorMessage(validation.error || 'Enter a valid 10-digit Indian mobile number.');
      return;
    }

    setLoading(true);
    const res = await sendPhoneOTP(phone);
    setLoading(false);

    if (res.success) {
      setFormattedPhone(res.formattedPhone);
      setDevOtpHint(res.devOtp || null);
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
      setErrorMessage('Enter the 6-digit verification code.');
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
              <Ionicons name="phone-portrait-outline" size={26} color={colors.primary} />
            </View>
            <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text, marginTop: SPACING.md }]}>
              Sign in with phone
            </Text>
            <Text
              style={[
                TYPOGRAPHY.bodyRegular,
                { color: colors.textSecondary, marginTop: SPACING.xs, textAlign: 'center' },
              ]}
            >
              We will send a 6-digit verification code to confirm your number.
            </Text>
            {otpSent && devOtpHint && (
              <Text style={[TYPOGRAPHY.caption, { color: colors.warning, marginTop: 8 }]}>
                Development OTP code: {devOtpHint}
              </Text>
            )}
          </View>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {!!errorMessage && (
              <View style={{ marginBottom: SPACING.md }}>
                <ErrorMessage message={errorMessage} />
              </View>
            )}

            {!otpSent ? (
              <>
                <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary, marginBottom: 6 }]}>
                  Mobile number
                </Text>
                <View
                  style={[
                    styles.inputContainer,
                    { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
                  ]}
                >
                  <View style={[styles.prefixBadge, { borderRightColor: colors.border }]}>
                    <Text style={[TYPOGRAPHY.bodyBold, { color: colors.text }]}>IN +91</Text>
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

                <View style={{ marginTop: SPACING.lg }}>
                  <PrimaryButton
                    label="Send verification code"
                    icon="paper-plane-outline"
                    onPress={handleSendOTP}
                    loading={loading}
                    disabled={phone.length < 10}
                  />
                </View>
              </>
            ) : (
              <>
                <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginBottom: SPACING.md }]}>
                  Enter the 6-digit code sent to{' '}
                  <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>{formattedPhone}</Text>
                </Text>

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
                          borderColor: digit ? colors.primary : colors.inputBorder,
                          color: colors.inputText,
                        },
                      ]}
                    />
                  ))}
                </View>

                <View style={{ marginTop: SPACING.lg }}>
                  <PrimaryButton
                    label="Verify and continue"
                    icon="checkmark-circle-outline"
                    onPress={handleVerify}
                    loading={loading}
                    disabled={otp.join('').length !== 6}
                  />
                </View>

                <View style={styles.resendRow}>
                  {countdown > 0 ? (
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                      Resend code in {countdown}s
                    </Text>
                  ) : (
                    <TouchableOpacity onPress={handleSendOTP}>
                      <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>
                        Resend code
                      </Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity onPress={() => setOtpSent(false)}>
                    <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.textSecondary }]}>
                      Change number
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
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
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    height: TOUCH_TARGET.inputHeight,
    paddingHorizontal: SPACING.md,
  },
  prefixBadge: {
    borderRightWidth: 1,
    paddingRight: SPACING.sm,
    marginRight: SPACING.sm,
  },
  input: {
    flex: 1,
    fontSize: 15,
    height: '100%',
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  otpBox: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '600',
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.md,
  },
});
