import { router, useLocalSearchParams } from 'expo-router';
import { Info } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { useSession } from '@/context/AuthContext';
import { normalizeKenyanPhone } from '@/domain/validation';
import { recordContribution } from '@/services/events';
import { colors, radii, spacing, typography } from '@/theme';

export default function ContributeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();

  const [name, setName] = useState(session?.user.name ?? '');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState<{ name?: string; phone?: string; amount?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Enter your name.';
    if (!phone.trim()) {
      next.phone = 'Enter your phone number.';
    } else if (!normalizeKenyanPhone(phone)) {
      next.phone = 'Enter a valid Kenyan number (e.g. 0723 456 789).';
    }
    const n = Number(amount);
    if (amount.trim() === '') {
      next.amount = 'Enter an amount.';
    } else if (!Number.isFinite(n) || n <= 0) {
      next.amount = 'Enter a valid positive amount.';
    } else if (!Number.isInteger(n)) {
      next.amount = 'Enter whole shillings (no decimals).';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (submitting) return;
    if (!validate()) return;

    setSubmitting(true);
    try {
      await recordContribution({
        eventId: id,
        contributorName: name.trim(),
        phone: normalizeKenyanPhone(phone) as string,
        amountKes: Math.round(Number(amount)),
        method: 'mpesa',
      });
      router.back();
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <View style={styles.demoBanner}>
        <Info size={16} color={colors.warning} />
        <Text style={styles.demoText}>
          Demo — M-Pesa isn’t connected yet (Phase 5). Submitting records your
          contribution as <Text style={styles.demoStrong}>pending</Text>, not paid.
        </Text>
      </View>

      <Text style={styles.heading}>Make a contribution</Text>
      <Text style={styles.subtitle}>
        We’ll send an M-Pesa prompt to the number you enter.
      </Text>

      <View style={styles.form}>
        <TextField
          label="Your name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            setErrors((e) => ({ ...e, name: undefined }));
          }}
          error={errors.name}
          autoCapitalize="words"
          placeholder="e.g. Brian Otieno"
        />
        <TextField
          label="Phone number"
          value={phone}
          onChangeText={(v) => {
            setPhone(v);
            setErrors((e) => ({ ...e, phone: undefined }));
          }}
          error={errors.phone}
          keyboardType="phone-pad"
          placeholder="07XX XXX XXX"
          autoComplete="tel"
        />
        <TextField
          label="Amount (KES)"
          value={amount}
          onChangeText={(v) => {
            setAmount(v);
            setErrors((e) => ({ ...e, amount: undefined }));
          }}
          error={errors.amount}
          keyboardType="number-pad"
          placeholder="e.g. 5000"
        />

        <Button label="Submit contribution" onPress={handleSubmit} loading={submitting} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  demoText: { ...typography.caption, color: colors.textSecondary, flex: 1 },
  demoStrong: { color: colors.warning },
  heading: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xl },
  form: { gap: spacing.lg },
});
