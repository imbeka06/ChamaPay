import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { useSession } from '@/context/AuthContext';
import { createEvent } from '@/services/events';
import { colors, spacing, typography } from '@/theme';

/** Parse a YYYY-MM-DD input into an ISO timestamp, or null if invalid/not a real date. */
function parseDeadline(input: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.toISOString();
}

export default function NewEventScreen() {
  const { session } = useSession();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [organizer, setOrganizer] = useState(session?.user.name ?? '');
  const [target, setTarget] = useState('');
  const [deadline, setDeadline] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = 'Enter a title.';
    if (target.trim() !== '') {
      const n = Number(target);
      if (!Number.isFinite(n) || n <= 0) next.target = 'Enter a valid positive amount.';
      else if (!Number.isInteger(n)) next.target = 'Enter whole shillings (no decimals).';
    }
    if (deadline.trim() !== '' && !parseDeadline(deadline)) {
      next.deadline = 'Use YYYY-MM-DD (e.g. 2026-12-31).';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (submitting || !validate()) return;
    setSubmitting(true);
    try {
      await createEvent({
        title: title.trim(),
        description: description.trim() || undefined,
        organizerName: organizer.trim() || undefined,
        targetKes: target.trim() === '' ? undefined : Math.round(Number(target)),
        deadline: deadline.trim() === '' ? undefined : (parseDeadline(deadline) ?? undefined),
      });
      router.back();
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <Text style={styles.heading}>New event</Text>
      <Text style={styles.subtitle}>
        Members will see this event and can contribute to it.
      </Text>

      <View style={styles.form}>
        <TextField
          label="Title"
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            setErrors((e) => ({ ...e, title: '' }));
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
          onChangeText={(v) => {
            setTarget(v);
            setErrors((e) => ({ ...e, target: '' }));
          }}
          error={errors.target}
          keyboardType="number-pad"
          placeholder="Optional, e.g. 250000"
        />
        <TextField
          label="Deadline"
          value={deadline}
          onChangeText={(v) => {
            setDeadline(v);
            setErrors((e) => ({ ...e, deadline: '' }));
          }}
          error={errors.deadline}
          placeholder="Optional, YYYY-MM-DD"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Button label="Create event" onPress={handleSubmit} loading={submitting} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xl },
  form: { gap: spacing.lg },
});
