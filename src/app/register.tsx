import { router } from 'expo-router';
import { Lock, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { useSession } from '@/context/AuthContext';
import { AuthError } from '@/services/auth';
import { colors, radii, spacing, typography } from '@/theme';

export default function RegisterScreen() {
  const { register } = useSession();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await register({ name, phone, password });
      // One home for joined and organised groups.
      router.replace('/');
    } catch (e) {
      setError(e instanceof AuthError ? e.message : 'Could not create your account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <View style={styles.brand}>
        <View style={styles.logoBadge}>
          <ShieldCheck size={30} color={colors.primary} />
        </View>
        <Text style={styles.wordmark}>Create account</Text>
        <Text style={styles.tagline}>
          One account does both: join groups with an invite code, and organise your own
          groups. You can sign in with this phone number on any device afterwards.
        </Text>
      </View>

      <View style={styles.form}>
        <TextField
          label="Full name"
          placeholder="e.g. Brian Otieno"
          autoCapitalize="words"
          value={name}
          onChangeText={setName}
        />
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
          placeholder="At least 8 characters"
          secureTextEntry
          autoCapitalize="none"
          value={password}
          onChangeText={setPassword}
        />

        {error ? (
          <View style={styles.errorBox}>
            <Lock size={16} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Button label="Create account" onPress={handleRegister} loading={submitting} />
        <Button
          label="I already have an account"
          variant="ghost"
          onPress={() => router.replace('/login')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', marginBottom: spacing.xl, gap: spacing.sm },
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
  wordmark: { ...typography.display, color: colors.textPrimary, textAlign: 'center' },
  tagline: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  form: { gap: spacing.lg },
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
});
