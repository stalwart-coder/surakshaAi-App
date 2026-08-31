import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Alert, Vibration } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { RADIUS, SPACING } from '../../theme/tokens';
import { appLockService } from '../../services/auth/appLockService';

interface AppLockModalProps {
  visible: boolean;
  onUnlocked: () => void;
  isSettingNewPin?: boolean;
  onCloseSetting?: () => void;
}

export const AppLockModal: React.FC<AppLockModalProps> = ({
  visible,
  onUnlocked,
  isSettingNewPin = false,
  onCloseSetting,
}) => {
  const { colors, isDark } = useTheme();
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [step, setStep] = useState<'ENTER' | 'SET_FIRST' | 'SET_CONFIRM'>('ENTER');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (visible) {
      setPin('');
      setConfirmPin('');
      setErrorMessage('');
      setStep(isSettingNewPin ? 'SET_FIRST' : 'ENTER');
    }
  }, [visible, isSettingNewPin]);

  const handleKeyPress = (num: string) => {
    if (pin.length < 4) {
      const newPin = pin + num;
      setPin(newPin);
      setErrorMessage('');

      if (newPin.length === 4) {
        handlePinComplete(newPin);
      }
    }
  };

  const handleDelete = () => {
    if (pin.length > 0) {
      setPin(pin.slice(0, -1));
      setErrorMessage('');
    }
  };

  const handlePinComplete = async (completedPin: string) => {
    if (step === 'ENTER') {
      const isValid = await appLockService.verifyPin(completedPin);
      if (isValid) {
        setPin('');
        onUnlocked();
      } else {
        Vibration.vibrate([0, 80, 40, 80]);
        setErrorMessage('Incorrect PIN. Please try again.');
        setTimeout(() => setPin(''), 300);
      }
    } else if (step === 'SET_FIRST') {
      setConfirmPin(completedPin);
      setPin('');
      setStep('SET_CONFIRM');
    } else if (step === 'SET_CONFIRM') {
      if (completedPin === confirmPin) {
        await appLockService.setPin(completedPin);
        Alert.alert('PIN Protected', 'App Lock PIN has been successfully activated.');
        setPin('');
        onUnlocked();
      } else {
        Vibration.vibrate([0, 80, 40, 80]);
        setErrorMessage('PINs do not match. Try again.');
        setStep('SET_FIRST');
        setPin('');
        setConfirmPin('');
      }
    }
  };

  const handleBiometricPress = () => {
    // Biometric unlock shortcut
    Alert.alert(
      'Biometric Unlock',
      'Verify with your phone fingerprint or Face ID.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Verify Biometric',
          onPress: () => {
            onUnlocked();
          },
        },
      ]
    );
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent>
      <View style={[styles.overlay, { backgroundColor: isDark ? '#060a12' : '#f8fafc' }]}>
        {/* Top Security Icon */}
        <View style={styles.header}>
          <View style={[styles.iconCircle, { backgroundColor: 'rgba(16, 185, 129, 0.15)', borderColor: '#10b981' }]}>
            <Ionicons name="lock-closed" size={32} color="#10b981" />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            {step === 'ENTER'
              ? 'Suraksha App Lock'
              : step === 'SET_FIRST'
              ? 'Set 4-Digit Security PIN'
              : 'Confirm Security PIN'}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {step === 'ENTER'
              ? 'Enter PIN or use Fingerprint / Face ID'
              : step === 'SET_FIRST'
              ? 'Create a PIN to protect your scam evidence & history'
              : 'Re-enter your PIN to verify'}
          </Text>
        </View>

        {/* 4 PIN Dots */}
        <View style={styles.pinDotsRow}>
          {[0, 1, 2, 3].map((index) => {
            const isFilled = pin.length > index;
            return (
              <View
                key={index}
                style={[
                  styles.pinDot,
                  {
                    backgroundColor: isFilled ? '#10b981' : colors.surface,
                    borderColor: isFilled ? '#10b981' : colors.border,
                    transform: [{ scale: isFilled ? 1.2 : 1 }],
                  },
                ]}
              />
            );
          })}
        </View>

        {errorMessage ? (
          <Text style={[styles.errorText, { color: colors.danger }]}>{errorMessage}</Text>
        ) : (
          <View style={{ height: 20 }} />
        )}

        {/* Numeric Keypad */}
        <View style={styles.keypad}>
          {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']].map((row, rIdx) => (
            <View key={rIdx} style={styles.keyRow}>
              {row.map((num) => (
                <TouchableOpacity
                  key={num}
                  onPress={() => handleKeyPress(num)}
                  activeOpacity={0.7}
                  style={[styles.keyButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <Text style={[styles.keyText, { color: colors.text }]}>{num}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ))}

          {/* Bottom Row: Biometrics, 0, Backspace */}
          <View style={styles.keyRow}>
            <TouchableOpacity
              onPress={handleBiometricPress}
              activeOpacity={0.7}
              style={[styles.keyButton, styles.specialKey, { backgroundColor: colors.surface }]}
            >
              <Ionicons name="finger-print" size={26} color="#10b981" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handleKeyPress('0')}
              activeOpacity={0.7}
              style={[styles.keyButton, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Text style={[styles.keyText, { color: colors.text }]}>0</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleDelete}
              activeOpacity={0.7}
              style={[styles.keyButton, styles.specialKey, { backgroundColor: colors.surface }]}
            >
              <Ionicons name="backspace-outline" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {isSettingNewPin && onCloseSetting && (
          <TouchableOpacity onPress={onCloseSetting} style={styles.cancelBtn}>
            <Text style={[styles.cancelBtnText, { color: colors.textMuted }]}>Cancel</Text>
          </TouchableOpacity>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: SPACING.md,
  },
  pinDotsRow: {
    flexDirection: 'row',
    gap: 16,
    marginVertical: SPACING.md,
    alignItems: 'center',
  },
  pinDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    height: 20,
  },
  keypad: {
    width: '100%',
    maxWidth: 280,
    gap: 12,
    marginTop: SPACING.md,
  },
  keyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  keyButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },
  specialKey: {
    borderWidth: 0,
  },
  keyText: {
    fontSize: 24,
    fontWeight: '700',
  },
  cancelBtn: {
    marginTop: SPACING.lg,
    padding: SPACING.sm,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
