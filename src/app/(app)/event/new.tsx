import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { Screen } from '@/components/common/Screen';
import { EventForm } from '@/features/events/EventForm';
import { createEvent } from '@/services/events';
import { colors, spacing, typography } from '@/theme';

export default function NewEventScreen() {
  return (
    <Screen scroll>
      <Text style={styles.heading}>New event</Text>
      <Text style={styles.subtitle}>
        Members who join with the invite code can see this event and contribute.
      </Text>

      <EventForm
        submitLabel="Create event"
        onSubmit={async (input) => {
          await createEvent(input);
          router.back();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xl },
});
