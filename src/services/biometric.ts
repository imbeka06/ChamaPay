/**
 * Biometric unlock (Face ID / Touch ID / fingerprint / iris) via expo-local-authentication.
 *
 * Security note: biometrics authenticate the *device holder* locally. They are used only to
 * unlock an already-established password-backed session — never as the sole remote identity
 * proof, and never to capture or transmit an M-Pesa PIN.
 */
import * as LocalAuthentication from 'expo-local-authentication';

export interface BiometricAvailability {
  supported: boolean;
  enrolled: boolean;
  authTypeLabel?: string;
}

export async function getBiometricAvailability(): Promise<BiometricAvailability> {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    if (!hasHardware) return { supported: false, enrolled: false };

    const [enrolled, types] = await Promise.all([
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);

    const label =
      types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
        ? 'Face ID'
        : types.includes(LocalAuthentication.AuthenticationType.IRIS)
          ? 'Iris'
          : types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
            ? 'Fingerprint'
            : 'Biometric';

    return { supported: true, enrolled, authTypeLabel: label };
  } catch {
    return { supported: false, enrolled: false };
  }
}

/** Prompts the device holder to authenticate. Returns true on success. */
export async function authenticateAsync(promptMessage: string): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage });
    return result.success;
  } catch {
    return false;
  }
}
