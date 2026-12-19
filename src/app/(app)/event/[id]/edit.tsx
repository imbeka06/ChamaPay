import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/common/Screen';
import { StateView } from '@/components/common/StateView';
import type { Event } from '@/domain/models';
import { EventForm } from '@/features/events/EventForm';
import { getEvent, updateEvent } from '@/services/events';
import { colors, spacing, typography } from '@/theme';

type LoadState = 'loading' | 'ready' | 'notfound' | 'error';

export default function EditEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [event, setEvent] = useState<Event | null>(null);
  const [state, setState] = useState<LoadState>(id ? 'loading' : 'notfound');

  const load = useCallback(() => {
    if (!id) return;
    setState('loading');
    getEvent(id)
      .then((data) => {
        if (!data) {
          setEvent(null);
          setState('notfound');
          return;
        }
        setEvent(data);
        setState('ready');
      })
      .catch(() => setState('error'));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (state === 'loading' || state === 'error' || state === 'notfound' || !event) {
    return (
      <View style={styles.center}>
        {state === 'loading' ? (
          <StateView kind="loading" />
        ) : state === 'error' ? (
          <StateView kind="error" onRetry={load} />
        ) : (
          <StateView kind="empty" title="Event not found" />
        )}
      </View>
    );
  }

  return (
    <Screen scroll>
      <Text style={styles.heading}>Edit event</Text>
      <Text style={styles.subtitle}>
        Changes are visible to members immediately. The invite code stays the same.
      </Text>

      <EventForm
        initial={{
          title: event.title,
          description: event.description,
          organizerName: event.organizerName,
          targetKes: event.targetKes,
          deadline: event.deadline,
          payoutMethod: event.payoutMethod,
          payoutMpesaPhone: event.payoutMpesaPhone,
          payoutPaybillNumber: event.payoutPaybillNumber,
          payoutPaybillAccount: event.payoutPaybillAccount,
          payoutTillNumber: event.payoutTillNumber,
          payoutBankName: event.payoutBankName,
          payoutBankAccountName: event.payoutBankAccountName,
          payoutBankAccountNumber: event.payoutBankAccountNumber,
        }}
        submitLabel="Save changes"
        onSubmit={async (input) => {
          const updated = await updateEvent(event.id, input);
          if (!updated) throw new Error('This event no longer exists.');
          router.back();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.background, justifyContent: 'center' },
  heading: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xl },
});
