import { router } from 'expo-router';
import { Ticket } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { joinEventByInviteCode } from '@/services/events';
import { colors, radii, spacing, typography } from '@/theme';
import { errorMessage } from '@/utils/errors';

export default function JoinEventScreen() {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleJoin = async () => {
    if (submitting) return;
    setError(null);

    if (!code.trim()) {
      setError('Enter the invite code your organiser shared.');
      return;
    }

    setSubmitting(true);
    try {
      const { event, alreadyJoined } = await joinEventByInviteCode(code);
      router.replace({ pathname: '/event/[id]', params: { id: event.id } });
      if (alreadyJoined) {
        // Already a member: the event screen is the useful destination.
      }
    } catch (e) {
      setError(errorMessage(e, 'Could not join that event. Check the code and try again.'));
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <View style={styles.badge}>
          <Ticket size={26} color={colors.primary} />
        </View>
        <Text style={styles.heading}>Join an event</Text>
        <Text style={styles.subtitle}>
          Ask your organiser for the invite code (it starts with CP-) and enter it
          here to see the event and its contributions.
        </Text>
      </View>

      <View style={styles.form}>
        <TextField
          label="Invite code"
          value={code}
          onChangeText={(value) => {
            setCode(value);
            setError(null);
          }}
          placeholder="e.g. CP-HARAMBEE"
          autoCapitalize="characters"
          autoCorrect={false}
        />

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Button label="Join event" onPress={handleJoin} loading={submitting} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.sm, marginBottom: spacing.xl, alignItems: 'center' },
  badge: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  heading: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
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
