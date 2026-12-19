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
import { useSession } from '@/context/AuthContext';
import { listEventOverviews, type EventOverview } from '@/services/events';
import { colors, radii, spacing, typography } from '@/theme';

type LoadState = 'loading' | 'ready' | 'error';

export default function GroupsHomeScreen() {
  const { session } = useSession();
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

  const myId = session?.user.id;
  const ordered = useMemo(() => {
    const organised = overviews.filter((o) => o.event.createdBy === myId);
    const joined = overviews.filter((o) => o.event.createdBy !== myId);
    return [...organised, ...joined];
  }, [overviews, myId]);

  const visible = useMemo(
    () =>
      selectedId ? ordered.filter((overview) => overview.event.id === selectedId) : ordered,
    [ordered, selectedId],
  );

  const firstName = session?.user.name.split(' ')[0] ?? 'there';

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
            <Text style={styles.heading}>Hi {firstName} 👋</Text>
            <Text style={styles.subtitle}>
              One account for everything: join groups with an invite code, and organise
              your own groups.
            </Text>
            <View style={styles.actions}>
              <Button
                label="Join with invite code"
                variant="secondary"
                onPress={() => router.push('/join')}
              />
              <Button label="Organise a new group" onPress={() => router.push('/event/new')} />
            </View>
            {ordered.length > 1 ? (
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
                  {ordered.map((overview) => {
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
            {ordered.length > 0 ? (
              <Text style={styles.sectionTitle}>Your groups</Text>
            ) : null}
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
                title="No groups yet"
                message="Join a group with an invite code, or create your first group event."
              />
              <Button label="Join with invite code" onPress={() => router.push('/join')} />
              <Button
                label="Organise a new group"
                variant="secondary"
                onPress={() => router.push('/event/new')}
              />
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
  actions: { gap: spacing.sm, marginTop: spacing.xs },
  pickerBlock: { gap: spacing.xs, marginTop: spacing.sm },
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
  sectionTitle: {
    ...typography.heading,
    color: colors.textPrimary,
    marginTop: spacing.sm,
  },
  separator: { height: spacing.md },
  empty: { gap: spacing.md },
});
