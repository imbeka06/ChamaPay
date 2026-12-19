import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { normalizeKenyanPhone } from '@/domain/validation';
import { recordManualContribution } from '@/services/events';
import { colors, radii, spacing, typography } from '@/theme';

type Method = 'cash' | 'bank';

export default function ManualContributionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Method>('cash');
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Enter the contributor’s name.';
    if (phone.trim() !== '' && !normalizeKenyanPhone(phone)) {
      next.phone = 'Enter a valid Kenyan number (e.g. 0723 456 789).';
    }
    const value = Number(amount);
    if (amount.trim() === '') next.amount = 'Enter an amount.';
    else if (!Number.isFinite(value) || value <= 0) {
      next.amount = 'Enter a valid positive amount.';
    } else if (!Number.isInteger(value)) {
      next.amount = 'Enter whole shillings (no decimals).';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      await recordManualContribution({
        eventId: id,
        contributorName: name.trim(),
        phone: phone.trim() === '' ? undefined : (normalizeKenyanPhone(phone) ?? undefined),
        amountKes: Math.round(Number(amount)),
        method,
        reference: reference.trim() || undefined,
      });
      router.back();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Could not record this contribution.',
      );
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <Text style={styles.heading}>Record manual contribution</Text>
      <Text style={styles.subtitle}>
        For cash or direct bank transfers you collected in person. This is recorded
        as a manual, admin-verified entry — not an M-Pesa payment.
      </Text>

      <View style={styles.form}>
        <TextField
          label="Contributor name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setErrors((current) => ({ ...current, name: '' }));
          }}
          error={errors.name}
          placeholder="e.g. Amina Yusuf"
          autoCapitalize="words"
        />
        <TextField
          label="Phone number"
          value={phone}
          onChangeText={(value) => {
            setPhone(value);
            setErrors((current) => ({ ...current, phone: '' }));
          }}
          error={errors.phone}
          keyboardType="phone-pad"
          placeholder="Optional, 07XX XXX XXX"
          autoComplete="tel"
        />
        <TextField
          label="Amount (KES)"
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            setErrors((current) => ({ ...current, amount: '' }));
          }}
          error={errors.amount}
          keyboardType="number-pad"
          placeholder="e.g. 10000"
        />

        <View>
          <Text style={styles.methodLabel}>Payment method</Text>
          <View style={styles.methodRow}>
            <MethodButton
              label="Cash"
              active={method === 'cash'}
              onPress={() => setMethod('cash')}
            />
            <MethodButton
              label="Bank transfer"
              active={method === 'bank'}
              onPress={() => setMethod('bank')}
            />
          </View>
        </View>

        <TextField
          label="Reference"
          value={reference}
          onChangeText={setReference}
          placeholder="Optional, e.g. receipt / slip number"
          autoCapitalize="none"
        />

        {formError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        ) : null}

        <Button label="Record contribution" onPress={handleSubmit} loading={submitting} />
      </View>
    </Screen>
  );
}

function MethodButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.methodButton, active && styles.methodButtonActive]}
    >
      <Text style={[styles.methodButtonText, active && styles.methodButtonTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xl },
  form: { gap: spacing.lg },
  methodLabel: { ...typography.label, color: colors.textSecondary, marginBottom: spacing.xs },
  methodRow: { flexDirection: 'row', gap: spacing.sm },
  methodButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.inputBackground,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  methodButtonActive: { borderColor: colors.primary, backgroundColor: colors.surface },
  methodButtonText: { ...typography.bodyMedium, color: colors.textSecondary },
  methodButtonTextActive: { color: colors.primary },
  errorBox: {
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  errorText: { ...typography.caption, color: colors.danger },
});
