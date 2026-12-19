import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { TextField } from '@/components/common/TextField';
import { normalizeKenyanPhone } from '@/domain/validation';
import type { CreateEventInput, PayoutMethod } from '@/services/events';
import { colors, radii, spacing, typography } from '@/theme';
import { parseDeadlineInput } from '@/utils/date';
import { errorMessage } from '@/utils/errors';

export interface EventFormInitial {
  title?: string;
  description?: string;
  organizerName?: string;
  targetKes?: number;
  deadline?: string;
  payoutMethod?: PayoutMethod;
  payoutMpesaPhone?: string;
  payoutPaybillNumber?: string;
  payoutPaybillAccount?: string;
  payoutTillNumber?: string;
  payoutBankName?: string;
  payoutBankAccountName?: string;
  payoutBankAccountNumber?: string;
}

interface EventFormProps {
  initial?: EventFormInitial;
  submitLabel: string;
  onSubmit: (input: CreateEventInput) => Promise<void>;
}

function initialDeadline(iso: string | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

/** Shared form for creating and editing an event. */
export function EventForm({ initial, submitLabel, onSubmit }: EventFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [organizer, setOrganizer] = useState(initial?.organizerName ?? '');
  const [target, setTarget] = useState(
    initial?.targetKes ? String(initial.targetKes) : '',
  );
  const [deadline, setDeadline] = useState(initialDeadline(initial?.deadline));
  const [payoutMethod, setPayoutMethod] = useState<'' | PayoutMethod>(
    initial?.payoutMethod ?? '',
  );
  const [payoutPhone, setPayoutPhone] = useState(initial?.payoutMpesaPhone ?? '');
  const [paybillNumber, setPaybillNumber] = useState(initial?.payoutPaybillNumber ?? '');
  const [paybillAccount, setPaybillAccount] = useState(initial?.payoutPaybillAccount ?? '');
  const [tillNumber, setTillNumber] = useState(initial?.payoutTillNumber ?? '');
  const [bankName, setBankName] = useState(initial?.payoutBankName ?? '');
  const [bankAccountName, setBankAccountName] = useState(
    initial?.payoutBankAccountName ?? '',
  );
  const [bankAccountNumber, setBankAccountNumber] = useState(
    initial?.payoutBankAccountNumber ?? '',
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = 'Enter a title.';

    if (target.trim() !== '') {
      const value = Number(target);
      if (!Number.isFinite(value) || value <= 0) {
        next.target = 'Enter a valid positive amount.';
      } else if (!Number.isInteger(value)) {
        next.target = 'Enter whole shillings (no decimals).';
      }
    }

    if (deadline.trim() !== '') {
      const iso = parseDeadlineInput(deadline);
      if (!iso) {
        next.deadline = 'Use YYYY-MM-DD (e.g. 2026-12-31).';
      } else if (new Date(iso).getTime() <= Date.now()) {
        next.deadline = 'Choose a date in the future.';
      }
    }

    if (payoutMethod === 'mpesa' && !normalizeKenyanPhone(payoutPhone)) {
      next.payout = 'Enter a valid M-Pesa number (e.g. 0723 456 789).';
    }
    if (payoutMethod === 'paybill' && !/^\d{4,12}$/.test(paybillNumber.replace(/\D/g, ''))) {
      next.payout = 'Enter a valid M-Pesa Paybill number.';
    }
    if (payoutMethod === 'till' && !/^\d{4,12}$/.test(tillNumber.replace(/\D/g, ''))) {
      next.payout = 'Enter a valid M-Pesa Till number.';
    }
    if (payoutMethod === 'bank') {
      if (!bankName.trim() || !bankAccountName.trim() || !bankAccountNumber.trim()) {
        next.payout = 'Enter the bank name, account name and account number.';
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setFormError(null);
    if (!validate()) return;

    const emptyPayout = {
      payoutMpesaPhone: null,
      payoutPaybillNumber: null,
      payoutPaybillAccount: null,
      payoutTillNumber: null,
      payoutBankName: null,
      payoutBankAccountName: null,
      payoutBankAccountNumber: null,
    };
    const payoutFields =
      payoutMethod === 'mpesa'
        ? {
            ...emptyPayout,
            payoutMethod: 'mpesa' as const,
            payoutMpesaPhone: normalizeKenyanPhone(payoutPhone),
          }
        : payoutMethod === 'paybill'
          ? {
              ...emptyPayout,
              payoutMethod: 'paybill' as const,
              payoutPaybillNumber: paybillNumber.replace(/\D/g, ''),
              payoutPaybillAccount: paybillAccount.trim() || null,
            }
          : payoutMethod === 'till'
            ? {
                ...emptyPayout,
                payoutMethod: 'till' as const,
                payoutTillNumber: tillNumber.replace(/\D/g, ''),
              }
            : payoutMethod === 'bank'
              ? {
                  ...emptyPayout,
                  payoutMethod: 'bank' as const,
                  payoutBankName: bankName.trim(),
                  payoutBankAccountName: bankAccountName.trim(),
                  payoutBankAccountNumber: bankAccountNumber.trim(),
                }
              : { ...emptyPayout, payoutMethod: null };

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || undefined,
        organizerName: organizer.trim() || undefined,
        targetKes: target.trim() === '' ? undefined : Math.round(Number(target)),
        deadline:
          deadline.trim() === ''
            ? undefined
            : (parseDeadlineInput(deadline) ?? undefined),
        ...payoutFields,
      });
    } catch (error) {
      setFormError(errorMessage(error, 'Could not save the event. Try again.'));
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.form}>
      <TextField
        label="Title"
        value={title}
        onChangeText={(value) => {
          setTitle(value);
          setErrors((current) => ({ ...current, title: '' }));
        }}
        error={errors.title}
        placeholder="e.g. Harambee — School Fees"
        autoCapitalize="sentences"
      />
      <TextField
        label="Description"
        value={description}
        onChangeText={setDescription}
        placeholder="Optional"
        multiline
        numberOfLines={3}
      />
      <TextField
        label="Organizer"
        value={organizer}
        onChangeText={setOrganizer}
        placeholder="Optional"
        autoCapitalize="words"
      />
      <TextField
        label="Target (KES)"
        value={target}
        onChangeText={(value) => {
          setTarget(value);
          setErrors((current) => ({ ...current, target: '' }));
        }}
        error={errors.target}
        keyboardType="number-pad"
        placeholder="Optional, e.g. 250000"
      />
      <TextField
        label="Deadline"
        value={deadline}
        onChangeText={(value) => {
          setDeadline(value);
          setErrors((current) => ({ ...current, deadline: '' }));
        }}
        error={errors.deadline}
        placeholder="Optional, YYYY-MM-DD"
        autoCapitalize="none"
        autoCorrect={false}
      />

      <View style={styles.payoutBlock}>
        <Text style={styles.payoutTitle}>Where contributions go</Text>
        <Text style={styles.payoutHint}>
          Members will see these details. When a member pays, the money goes from
          Paystack to this destination automatically.
        </Text>
        <View style={styles.methodRow}>
          <MethodButton
            label="M-Pesa number"
            active={payoutMethod === 'mpesa'}
            onPress={() => {
              setPayoutMethod(payoutMethod === 'mpesa' ? '' : 'mpesa');
              setErrors((current) => ({ ...current, payout: '' }));
            }}
          />
          <MethodButton
            label="Paybill"
            active={payoutMethod === 'paybill'}
            onPress={() => {
              setPayoutMethod(payoutMethod === 'paybill' ? '' : 'paybill');
              setErrors((current) => ({ ...current, payout: '' }));
            }}
          />
        </View>
        <View style={styles.methodRow}>
          <MethodButton
            label="Till"
            active={payoutMethod === 'till'}
            onPress={() => {
              setPayoutMethod(payoutMethod === 'till' ? '' : 'till');
              setErrors((current) => ({ ...current, payout: '' }));
            }}
          />
          <MethodButton
            label="Bank account"
            active={payoutMethod === 'bank'}
            onPress={() => {
              setPayoutMethod(payoutMethod === 'bank' ? '' : 'bank');
              setErrors((current) => ({ ...current, payout: '' }));
            }}
          />
        </View>

        {payoutMethod === 'mpesa' ? (
          <TextField
            label="M-Pesa number"
            value={payoutPhone}
            onChangeText={(value) => {
              setPayoutPhone(value);
              setErrors((current) => ({ ...current, payout: '' }));
            }}
            error={errors.payout}
            keyboardType="phone-pad"
            placeholder="e.g. 0723 456 789"
            autoComplete="tel"
          />
        ) : null}

        {payoutMethod === 'paybill' ? (
          <>
            <TextField
              label="Paybill number"
              value={paybillNumber}
              onChangeText={(value) => {
                setPaybillNumber(value);
                setErrors((current) => ({ ...current, payout: '' }));
              }}
              error={errors.payout}
              keyboardType="number-pad"
              placeholder="e.g. 522522"
            />
            <TextField
              label="Paybill account number"
              value={paybillAccount}
              onChangeText={setPaybillAccount}
              placeholder="Optional, e.g. 1234567"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </>
        ) : null}

        {payoutMethod === 'till' ? (
          <TextField
            label="Till number"
            value={tillNumber}
            onChangeText={(value) => {
              setTillNumber(value);
              setErrors((current) => ({ ...current, payout: '' }));
            }}
            error={errors.payout}
            keyboardType="number-pad"
            placeholder="e.g. 5123456"
          />
        ) : null}

        {payoutMethod === 'bank' ? (
          <>
            <TextField
              label="Bank name"
              value={bankName}
              onChangeText={(value) => {
                setBankName(value);
                setErrors((current) => ({ ...current, payout: '' }));
              }}
              placeholder="e.g. Equity Bank"
              autoCapitalize="words"
            />
            <TextField
              label="Account name"
              value={bankAccountName}
              onChangeText={(value) => {
                setBankAccountName(value);
                setErrors((current) => ({ ...current, payout: '' }));
              }}
              placeholder="e.g. Chama Group"
              autoCapitalize="words"
            />
            <TextField
              label="Account number"
              value={bankAccountNumber}
              onChangeText={(value) => {
                setBankAccountNumber(value);
                setErrors((current) => ({ ...current, payout: '' }));
              }}
              error={errors.payout}
              placeholder="e.g. 0123456789"
              keyboardType="number-pad"
            />
          </>
        ) : null}
      </View>

      {formError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{formError}</Text>
        </View>
      ) : null}

      <Button label={submitLabel} onPress={handleSubmit} loading={submitting} />
    </View>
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
  form: { gap: spacing.lg },
  payoutBlock: { gap: spacing.md },
  payoutTitle: { ...typography.subheading, color: colors.textPrimary },
  payoutHint: { ...typography.caption, color: colors.textSecondary },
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
