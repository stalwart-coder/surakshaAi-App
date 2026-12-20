import { Alert, Platform } from 'react-native';

/**
 * Displays an informational alert across iOS, Android, and Web.
 */
export function showAlert(title: string, message?: string): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
    window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

/**
 * Displays a confirmation dialog across iOS, Android, and Web.
 * On React Native Web, Alert.alert() is a no-op, so window.confirm() is used.
 */
export function confirmAction(
  title: string,
  message: string,
  onConfirm: () => void | Promise<void>,
  confirmLabel: string = 'Confirm',
  destructive: boolean = false
): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
    if (window.confirm(`${title}\n\n${message}`)) {
      Promise.resolve(onConfirm()).catch(() => {});
    }
    return;
  }

  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: confirmLabel,
      style: destructive ? 'destructive' : 'default',
      onPress: () => {
        Promise.resolve(onConfirm()).catch(() => {});
      },
    },
  ]);
}
