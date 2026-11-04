import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { StateView } from '@/components/common/StateView';
import { EventCard } from '@/components/events/EventCard';
import { listEventOverviews, type EventOverview } from '@/services/events';
import { colors, spacing, typography } from '@/theme';

type LoadState = 'loading' | 'ready' | 'error';

export default function AdminEvents() {
  const [overviews, setOverviews] = useState<EventOverview[]>([]);
  const [state, setState] = useState<LoadState>('loading');

  const load = useCallback(() => {
    listEventOverviews()
      .then((data) => {
        setOverviews(data);
        setState('ready');
      })
      .catch(() => {
        setState('error');
      });
  }, []);

  // Refetch on focus so newly created/edited events appear when returning.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const retry = useCallback(() => {
    setState('loading');
    load();
  }, [load]);

  return (
    <Screen>
      <FlatList
        data={overviews}
        keyExtractor={(o) => o.event.id}
        renderItem={({ item }) => <EventCard overview={item} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.heading}>Events</Text>
            <Text style={styles.subtitle}>Manage your group’s fundraisers.</Text>
            <Button label="New event" onPress={() => router.push('/event/new')} />
          </View>
        }
        ListEmptyComponent={
          state === 'loading' ? (
            <StateView kind="loading" />
          ) : state === 'error' ? (
            <StateView kind="error" onRetry={retry} />
          ) : (
            <StateView
              kind="empty"
              title="No events yet"
              message="Create your first event to start collecting contributions."
            />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: spacing.lg, gap: spacing.sm },
  heading: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.sm },
  separator: { height: spacing.md },
});
