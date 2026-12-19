import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { StateView } from '@/components/common/StateView';
import { EventCard } from '@/components/events/EventCard';
import { listEventOverviews, type EventOverview } from '@/services/events';
import { colors, radii, spacing, typography } from '@/theme';

type LoadState = 'loading' | 'ready' | 'error';

export default function AdminEvents() {
  const [overviews, setOverviews] = useState<EventOverview[]>([]);
  const [state, setState] = useState<LoadState>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await listEventOverviews();
      setOverviews(data);
      setSelectedId((current) =>
        current && data.some((overview) => overview.event.id === current) ? current : null,
      );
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

  const visible = useMemo(
    () =>
      selectedId ? overviews.filter((overview) => overview.event.id === selectedId) : overviews,
    [overviews, selectedId],
  );

  return (
    <Screen>
      <FlatList
        data={visible}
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
            {overviews.length > 1 ? (
              <View style={styles.pickerBlock}>
                <Text style={styles.pickerLabel}>Jump to a group</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pickerRow}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedId === null }}
                    onPress={() => setSelectedId(null)}
                    style={[styles.chip, selectedId === null && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, selectedId === null && styles.chipTextActive]}
                    >
                      All groups
                    </Text>
                  </Pressable>
                  {overviews.map((overview) => {
                    const active = selectedId === overview.event.id;
                    return (
                      <Pressable
                        key={overview.event.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => setSelectedId(overview.event.id)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {overview.event.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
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
  pickerBlock: { gap: spacing.xs, marginBottom: spacing.sm },
  pickerLabel: { ...typography.label, color: colors.textSecondary },
  pickerRow: { gap: spacing.sm, paddingRight: spacing.lg },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    maxWidth: 220,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.surfaceElevated },
  chipText: { ...typography.body, color: colors.textSecondary },
  chipTextActive: { color: colors.primary },
  separator: { height: spacing.md },
});
