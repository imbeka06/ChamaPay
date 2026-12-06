import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { StateView } from '@/components/common/StateView';
import { EventCard } from '@/components/events/EventCard';
import { useSession } from '@/context/AuthContext';
import { listEventOverviews, type EventOverview } from '@/services/events';
import { colors, spacing, typography } from '@/theme';

type LoadState = 'loading' | 'ready' | 'error';

export default function MemberDashboard() {
  const { session } = useSession();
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

  const firstName = session?.user.name.split(' ')[0] ?? 'there';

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
            <Text style={styles.heading}>Hi {firstName} 👋</Text>
            <Text style={styles.subtitle}>Pick an event to view or contribute.</Text>
            <Button
              label="Join with invite code"
              variant="secondary"
              onPress={() => router.push('/join')}
            />
          </View>
        }
        ListEmptyComponent={
          state === 'loading' ? (
            <StateView kind="loading" />
          ) : state === 'error' ? (
            <StateView kind="error" onRetry={retry} />
          ) : (
            <View style={styles.empty}>
              <StateView
                kind="empty"
                title="No events yet"
                message="Redeem your organiser’s invite code to see the event and its contributions."
              />
              <Button label="Join an event" onPress={() => router.push('/join')} />
            </View>
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: spacing.lg, gap: spacing.sm },
  heading: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary },
  separator: { height: spacing.md },
  empty: { gap: spacing.md },
});
