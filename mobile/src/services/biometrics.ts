import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

export interface BiometricStatus {
  isAvailable: boolean;
  hasHardware: boolean;
  isEnrolled: boolean;
  biometryType: string;
}

/**
 * Check if the device hardware supports biometrics and has enrolled prints/faces.
 */
export async function checkBiometricSupport(): Promise<BiometricStatus> {
  if (Platform.OS === 'web') {
    return {
      isAvailable: false,
      hasHardware: false,
      isEnrolled: false,
      biometryType: 'Desktop (Password Auth)',
    };
  }

  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    const supportedTypes = await LocalAuthentication.supportedAuthenticationTypesAsync();

    let biometryType = 'None';
    if (supportedTypes.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      biometryType = Platform.OS === 'ios' ? 'Face ID' : 'Facial Recognition';
    } else if (supportedTypes.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      biometryType = Platform.OS === 'ios' ? 'Touch ID' : 'Fingerprint Scanner';
    } else if (supportedTypes.includes(LocalAuthentication.AuthenticationType.IRIS)) {
      biometryType = 'Iris Recognition';
    }

    return {
      isAvailable: hasHardware && isEnrolled,
      hasHardware,
      isEnrolled,
      biometryType,
    };
  } catch (error) {
    return {
      isAvailable: false,
      hasHardware: false,
      isEnrolled: false,
      biometryType: 'Unavailable',
    };
  }
}

/**
 * Trigger biometric prompt (Face ID / Fingerprint / Device PIN fallback).
 */
export async function authenticateWithBiometrics(
  reason: string = 'Authenticate to access INVESTRA AI Forensic Vault'
): Promise<{ success: boolean; error?: string }> {
  if (Platform.OS === 'web') {
    return { success: false, error: 'Biometric hardware authentication is only available on mobile devices.' };
  }

  try {
    const status = await checkBiometricSupport();
    if (!status.hasHardware) {
      return { success: false, error: 'Biometric hardware not available on this device' };
    }
    if (!status.isEnrolled) {
      return { success: false, error: 'No biometrics enrolled. Please set up biometric security in device settings.' };
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      fallbackLabel: 'Use Enterprise Credentials',
      cancelLabel: 'Cancel',
      disableDeviceFallback: false,
    });

    if (result.success) {
      return { success: true };
    } else {
      return { success: false, error: (result as any).error || 'Biometric authentication was cancelled or failed' };
    }
  } catch (err: any) {
    return { success: false, error: err.message || 'Authentication error' };
  }
}
