import { router, useLocalSearchParams } from 'expo-router';
import { Info } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { useSession } from '@/context/AuthContext';
import { normalizeKenyanPhone } from '@/domain/validation';
import { recordContribution } from '@/services/events';
import { getPaymentConfig, initiateMpesaPayment } from '@/services/payments';
import { colors, radii, spacing, typography } from '@/theme';
import { errorMessage } from '@/utils/errors';

export default function ContributeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();

  const [name, setName] = useState(session?.user.name ?? '');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState<{ name?: string; phone?: string; amount?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [paymentsConfigured, setPaymentsConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    getPaymentConfig()
      .then((config) => setPaymentsConfigured(config.configured))
      .catch(() => setPaymentsConfigured(null));
  }, []);

  const validate = () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Enter your name.';
    if (!phone.trim()) {
      next.phone = 'Enter your phone number.';
    } else if (!normalizeKenyanPhone(phone)) {
      next.phone = 'Enter a valid Kenyan number (e.g. 0723 456 789).';
    }
    const value = Number(amount);
    if (amount.trim() === '') {
      next.amount = 'Enter an amount.';
    } else if (!Number.isFinite(value) || value <= 0) {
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
      const contribution = await recordContribution({
        eventId: id,
        contributorName: name.trim(),
        phone: normalizeKenyanPhone(phone) as string,
        amountKes: Math.round(Number(amount)),
      });

      if (paymentsConfigured) {
        try {
          await initiateMpesaPayment(contribution.id);
        } catch (error) {
          // Keep the pending contribution; the status screen lets the member retry.
          setFormError(errorMessage(error, 'Could not send the M-Pesa prompt.'));
        }
      }

      router.replace({
        pathname: '/payment/[id]',
        params: { id: contribution.id },
      });
    } catch (error) {
      setFormError(errorMessage(error, 'Could not record your contribution.'));
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      {paymentsConfigured === false ? (
        <View style={styles.demoBanner}>
          <Info size={16} color={colors.warning} />
          <Text style={styles.demoText}>
            M-Pesa is not switched on for this deployment yet. Submitting records your
            contribution as{' '}
            <Text style={styles.demoStrong}>pending</Text> until payments go live.
          </Text>
        </View>
      ) : null}

      <Text style={styles.heading}>Make a contribution</Text>
      <Text style={styles.subtitle}>
        {paymentsConfigured
          ? 'We’ll send an M-Pesa prompt to the number you enter.'
          : 'Record your contribution, then confirm it once payments are enabled.'}
      </Text>

      <View style={styles.form}>
        <TextField
          label="Your name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setErrors((current) => ({ ...current, name: undefined }));
          }}
          error={errors.name}
          autoCapitalize="words"
          placeholder="e.g. Brian Otieno"
        />
        <TextField
          label="Phone number"
          value={phone}
          onChangeText={(value) => {
            setPhone(value);
            setErrors((current) => ({ ...current, phone: undefined }));
          }}
          error={errors.phone}
          keyboardType="phone-pad"
          placeholder="07XX XXX XXX"
          autoComplete="tel"
        />
        <TextField
          label="Amount (KES)"
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            setErrors((current) => ({ ...current, amount: undefined }));
          }}
          error={errors.amount}
          keyboardType="number-pad"
          placeholder="e.g. 5000"
        />

        {formError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        ) : null}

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
  errorBox: {
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  errorText: { ...typography.caption, color: colors.danger },
});
