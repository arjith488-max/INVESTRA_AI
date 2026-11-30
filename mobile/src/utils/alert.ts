import { Alert, AlertButton, Platform } from 'react-native';

/**
 * Cross-platform alert helper.
 * Preserves native Alert.alert on Android/iOS and provides functional
 * browser/Electron alerts and confirm dialogs on Web.
 */
export function showAlert(
  title: string,
  message?: string,
  buttons?: AlertButton[]
): void {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }

  const text = message ? `${title}\n\n${message}` : title;

  if (buttons && buttons.length > 1) {
    const cancelBtn = buttons.find((b) => b.style === 'cancel');
    const actionBtn = buttons.find((b) => b.style !== 'cancel') || buttons[buttons.length - 1];

    const confirmed = typeof window !== 'undefined' && typeof window.confirm === 'function'
      ? window.confirm(text)
      : true;

    if (confirmed) {
      actionBtn?.onPress?.();
    } else {
      cancelBtn?.onPress?.();
    }
    return;
  }

  if (typeof window !== 'undefined' && typeof window.alert === 'function') {
    window.alert(text);
  }
  buttons?.[0]?.onPress?.();
}
