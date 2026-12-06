import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { TextField } from '@/components/common/TextField';
import type { CreateEventInput } from '@/services/events';
import { colors, radii, spacing, typography } from '@/theme';
import { parseDeadlineInput } from '@/utils/date';
import { errorMessage } from '@/utils/errors';

export interface EventFormInitial {
  title?: string;
  description?: string;
  organizerName?: string;
  targetKes?: number;
  deadline?: string;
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

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setFormError(null);
    if (!validate()) return;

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

      {formError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{formError}</Text>
        </View>
      ) : null}

      <Button label={submitLabel} onPress={handleSubmit} loading={submitting} />
    </View>
  );
}

const styles = StyleSheet.create({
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
