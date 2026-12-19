import { router, useLocalSearchParams } from 'expo-router';
import { Lock, ShieldCheck, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { useSession } from '@/context/AuthContext';
import { AuthError } from '@/services/auth';
import { colors, radii, spacing, typography } from '@/theme';

type RoleChoice = 'member' | 'admin';

export default function RegisterScreen() {
  const { register } = useSession();
  const params = useLocalSearchParams<{ role?: string }>();

  const [role, setRole] = useState<RoleChoice>(params.role === 'admin' ? 'admin' : 'member');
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
      await register({ name, phone, password, role });
      // Organisers land on the new-event form; members redeem an invite code.
      router.replace(role === 'admin' ? '/event/new' : '/join');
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
          Choose how you will use ChamaPay. You can sign in with this phone number on
          any device afterwards.
        </Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.sectionLabel}>I want to (tap to choose)</Text>
        <View style={styles.roleRow}>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: role === 'member' }}
            style={[styles.roleCard, role === 'member' && styles.roleCardActive]}
            onPress={() => setRole('member')}
          >
            <Users size={20} color={role === 'member' ? colors.primary : colors.textSecondary} />
            <Text style={[styles.roleTitle, role === 'member' && styles.roleTitleActive]}>
              Join a group
            </Text>
            <Text style={styles.roleHint}>Member — join with an invite code</Text>
          </Pressable>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: role === 'admin' }}
            style={[styles.roleCard, role === 'admin' && styles.roleCardActive]}
            onPress={() => setRole('admin')}
          >
            <ShieldCheck size={20} color={role === 'admin' ? colors.primary : colors.textSecondary} />
            <Text style={[styles.roleTitle, role === 'admin' && styles.roleTitleActive]}>
              Organise groups
            </Text>
            <Text style={styles.roleHint}>Admin — create groups and events</Text>
          </Pressable>
        </View>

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

        <Button
          label={role === 'admin' ? 'Create organiser account' : 'Create member account'}
          onPress={handleRegister}
          loading={submitting}
        />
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
  sectionLabel: { ...typography.label, color: colors.textSecondary },
  roleRow: { flexDirection: 'row', gap: spacing.md },
  roleCard: {
    flex: 1,
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  roleCardActive: { borderColor: colors.primary, backgroundColor: colors.surfaceElevated },
  roleTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  roleTitleActive: { color: colors.primary },
  roleHint: { ...typography.caption, color: colors.textSecondary },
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
