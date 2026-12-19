import { router } from 'expo-router';
import { Fingerprint, Lock, ShieldCheck } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { useSession } from '@/context/AuthContext';
import { getBiometricAvailability, type BiometricAvailability } from '@/services/biometric';
import { AuthError } from '@/services/auth';
import { colors, radii, spacing, typography } from '@/theme';

export default function LoginScreen() {
  const { signIn, signOut, isLocked, unlockWithBiometric } = useSession();

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [enableBiometric, setEnableBiometric] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [biometric, setBiometric] = useState<BiometricAvailability>({
    supported: false,
    enrolled: false,
  });
  const [showForm, setShowForm] = useState(!isLocked);
  const [unlocking, setUnlocking] = useState(false);

  useEffect(() => {
    getBiometricAvailability().then(setBiometric);
  }, []);

  const handleSignIn = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await signIn({ phone, password }, enableBiometric);
      // Role-aware routing is handled by the root Stack.Protected guards.
    } catch (e) {
      setError(e instanceof AuthError ? e.message : 'Something went wrong. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    await signOut();
    setShowForm(true);
    setError(null);
  };

  const handleBiometricUnlock = useCallback(async () => {
    if (unlocking) return;
    setUnlocking(true);
    setError(null);
    const ok = await unlockWithBiometric();
    if (!ok) setError('Could not unlock. Use your password instead.');
    setUnlocking(false);
  }, [unlocking, unlockWithBiometric]);

  // Ask for biometrics straight away on the lock screen so a returning user
  // never has to type a password.
  const autoPrompted = useRef(false);
  useEffect(() => {
    if (!isLocked || autoPrompted.current) return;
    if (!biometric.supported || !biometric.enrolled) return;
    autoPrompted.current = true;
    const timer = setTimeout(() => {
      void handleBiometricUnlock();
    }, 150);
    return () => clearTimeout(timer);
  }, [isLocked, biometric, handleBiometricUnlock]);

  return (
    <Screen scroll>
      <View style={styles.brand}>
        <View style={styles.logoBadge}>
          <ShieldCheck size={30} color={colors.primary} />
        </View>
        <Text style={styles.wordmark}>ChamaPay</Text>
        <Text style={styles.tagline}>Group contributions, made trustworthy.</Text>
        <Text style={styles.roleHint}>
          Sign in with the phone number and password of your account.
        </Text>
      </View>

      {!isLocked ? (
        <View style={styles.getStarted}>
          <Text style={styles.getStartedTitle}>New to ChamaPay?</Text>
          <Button
            label="Create an account"
            variant="secondary"
            onPress={() => router.push('/register')}
          />
          <Text style={styles.getStartedHint}>
            One account lets you join groups with an invite code, and organise your own
            groups too.
          </Text>
        </View>
      ) : null}

      {isLocked ? (
        <View style={styles.lockedCard}>
          <Fingerprint size={40} color={colors.primary} />
          <Text style={styles.lockedTitle}>Unlock ChamaPay</Text>
          <Text style={styles.lockedBody}>
            Verify it’s you to open your account.
          </Text>
          {biometric.supported && biometric.enrolled ? (
            <Button
              label="Unlock with biometrics"
              onPress={handleBiometricUnlock}
              loading={unlocking}
            />
          ) : (
            <Text style={styles.lockedBody}>
              Biometric unlock isn’t set up on this device.
            </Text>
          )}
          <Button label="Use password instead" variant="ghost" onPress={() => setShowForm(true)} />
          <Button
            label="Sign in with another account"
            variant="ghost"
            onPress={handleSwitchAccount}
          />
        </View>
      ) : null}

      {(!isLocked || showForm) && (
        <View style={styles.form}>
          <TextField
            label="Phone number"
            placeholder="07XX XXX XXX"
            keyboardType="phone-pad"
            autoCapitalize="none"
            autoComplete="tel"
            value={phone}
            onChangeText={setPhone}
          />
          <TextField
            label="Password"
            placeholder="Your password"
            secureTextEntry
            autoCapitalize="none"
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={handleSignIn}
          />

          {biometric.supported && biometric.enrolled ? (
            <View style={styles.switchRow}>
              <View style={styles.switchTextWrap}>
                <Text style={styles.switchTitle}>Enable biometric unlock</Text>
                <Text style={styles.switchSubtitle}>
                  Use your face or fingerprint next time instead of your password.
                </Text>
              </View>
              <Switch
                value={enableBiometric}
                onValueChange={setEnableBiometric}
                trackColor={{ true: colors.primaryDark, false: colors.border }}
                thumbColor={enableBiometric ? colors.white : colors.textSecondary}
              />
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorBox}>
              <Lock size={16} color={colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Button label="Sign in" onPress={handleSignIn} loading={submitting} />
        </View>
      )}

      {__DEV__ ? (
        <View style={styles.demoBox}>
          <Text style={styles.demoTitle}>Demo accounts (dev only)</Text>
          <Text style={styles.demoText}>Admin — 0712 345 678 / admin123</Text>
          <Text style={styles.demoText}>Member — 0723 456 789 / member123</Text>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', marginBottom: spacing.xxxl, gap: spacing.sm },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  wordmark: { ...typography.display, color: colors.textPrimary },
  tagline: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  roleHint: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },

  getStarted: {
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
  getStartedTitle: { ...typography.subheading, color: colors.textPrimary, marginBottom: spacing.xs },
  getStartedHint: { ...typography.caption, color: colors.textSecondary, textAlign: 'center' },

  form: { gap: spacing.lg },

  lockedCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  lockedTitle: { ...typography.heading, color: colors.textPrimary },
  lockedBody: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },

  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  switchTextWrap: { flex: 1, gap: 2 },
  switchTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  switchSubtitle: { ...typography.caption, color: colors.textSecondary },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  errorText: { ...typography.caption, color: colors.danger, flex: 1 },

  demoBox: {
    marginTop: spacing.xxxl,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  demoTitle: { ...typography.label, color: colors.warning },
  demoText: { ...typography.caption, color: colors.textSecondary },
});
