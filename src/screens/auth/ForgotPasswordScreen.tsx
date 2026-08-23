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
import { validateEmail } from '../../services/auth/authService';

interface ForgotPasswordScreenProps {
  onNavigateLogin: () => void;
}

export const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({ onNavigateLogin }) => {
  const { resetPasswordRequest } = useAuth();
  const { colors } = useTheme();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleReset = async () => {
    setStatusMessage(null);
    const check = validateEmail(email);
    if (!check.isValid) {
      setStatusMessage({ type: 'error', text: check.error || 'Invalid email address' });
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
            Back to Sign In
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.header}>
        <View style={[styles.iconBox, { backgroundColor: colors.primaryMuted, borderColor: colors.primary }]}>
          <Ionicons name="key-outline" size={28} color={colors.primaryLight} />
        </View>
        <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text, marginTop: SPACING.md }]}>
          Reset Security Password
        </Text>
        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: SPACING.xs, textAlign: 'center' }]}>
          We will dispatch a secure recovery token to your registered email
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {statusMessage && (
          <View
            style={[
              styles.statusBox,
              {
                backgroundColor: statusMessage.type === 'success' ? colors.successSurface : colors.dangerSurface,
                borderColor: statusMessage.type === 'success' ? colors.success : colors.dangerBorder,
              },
            ]}
          >
            <Ionicons
              name={statusMessage.type === 'success' ? 'checkmark-circle' : 'alert-circle'}
              size={16}
              color={statusMessage.type === 'success' ? colors.success : colors.danger}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                TYPOGRAPHY.subTextMedium,
                { color: statusMessage.type === 'success' ? colors.success : colors.dangerText, flex: 1 },
              ]}
            >
              {statusMessage.text}
            </Text>
          </View>
        )}

        <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginBottom: SPACING.xs }]}>
          REGISTERED EMAIL
        </Text>
        <View style={[styles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
          <Ionicons name="mail-outline" size={18} color={colors.textMuted} style={{ marginRight: SPACING.sm }} />
          <TextInput
            value={email}
            onChangeText={(val) => {
              setEmail(val);
              setStatusMessage(null);
            }}
            placeholder="e.g. name@example.com"
            placeholderTextColor={colors.inputPlaceholder}
            keyboardType="email-address"
            autoCapitalize="none"
            style={[styles.input, { color: colors.inputText }]}
          />
        </View>

        <TouchableOpacity
          onPress={handleReset}
          disabled={loading || !email.trim()}
          activeOpacity={0.85}
          style={[
            styles.primaryButton,
            {
              backgroundColor: colors.primary,
              opacity: loading || !email.trim() ? 0.6 : 1,
            },
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <Text style={[TYPOGRAPHY.buttonPrimary, { color: '#ffffff' }]}>Send Recovery Token</Text>
              <Ionicons name="send" size={16} color="#ffffff" />
            </>
          )}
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
  statusBox: {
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
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    gap: SPACING.xs,
  },
});
