import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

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
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await listEventOverviews();
      setOverviews(data);
      setState('ready');
    } catch {
      setState('error');
    }
  }, []);

  // Refetch on focus so newly created/edited events appear when returning.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const retry = useCallback(async () => {
    setState('loading');
    await load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return (
    <Screen>
      <FlatList
        data={overviews}
        keyExtractor={(overview) => overview.event.id}
        renderItem={({ item }) => <EventCard overview={item} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.heading}>Your groups</Text>
            <Text style={styles.subtitle}>
              Groups you organise. Open one to see its ledger and invite code.
            </Text>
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
              title="No groups yet"
              message="Create your first group event to start collecting contributions."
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
