import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { ProgressBar } from '@/components/common/ProgressBar';
import { StatCard } from '@/components/common/StatCard';
import { StateView } from '@/components/common/StateView';
import { ContributionListItem } from '@/components/contributions/ContributionListItem';
import { getEventOverview, type EventOverview } from '@/services/events';
import { colors, radii, spacing, typography } from '@/theme';
import { formatDate, formatKes } from '@/utils/format';

type LoadState = 'loading' | 'ready' | 'error' | 'notfound';

export default function EventDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [overview, setOverview] = useState<EventOverview | null>(null);
  const [state, setState] = useState<LoadState>('loading');

  const load = useCallback(async () => {
    if (!id) {
      setState('notfound');
      return;
    }
    setState('loading');
    try {
      const data = await getEventOverview(id);
      if (!data) {
        setOverview(null);
        setState('notfound');
        return;
      }
      setOverview(data);
      setState('ready');
    } catch {
      setState('error');
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (state === 'loading' || state === 'error' || state === 'notfound' || !overview) {
    return (
      <View style={styles.center}>
        {state === 'loading' ? (
          <StateView kind="loading" />
        ) : state === 'error' ? (
          <StateView kind="error" onRetry={load} />
        ) : (
          <StateView kind="empty" title="Event not found" message="This event may have been removed." />
        )}
      </View>
    );
  }

  const { event, contributions, summary } = overview;

  return (
    <FlatList
      data={contributions}
      keyExtractor={(c) => c.id}
      renderItem={({ item }) => <ContributionListItem contribution={item} />}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{event.title}</Text>
            <View style={[styles.stateBadge, event.isOpen ? styles.open : styles.closed]}>
              <Text
                style={[
                  styles.stateText,
                  { color: event.isOpen ? colors.success : colors.textSecondary },
                ]}
              >
                {event.isOpen ? 'Open' : 'Closed'}
              </Text>
            </View>
          </View>

          {event.organizerName ? (
            <Text style={styles.organizer}>Organised by {event.organizerName}</Text>
          ) : null}
          {event.description ? (
            <Text style={styles.description}>{event.description}</Text>
          ) : null}

          <View style={styles.summaryCard}>
            <Text style={styles.collectedLabel}>Collected</Text>
            <Text style={styles.collectedAmount}>
              {formatKes(summary.confirmedTotalKes)}
            </Text>

            {summary.hasTarget ? (
              <View style={styles.progressBlock}>
                <ProgressBar value={summary.progressPercent ?? 0} />
                <Text style={styles.progressLabel}>
                  {summary.progressPercent ?? 0}% of {formatKes(event.targetKes ?? 0)}
                </Text>
              </View>
            ) : null}

            {event.deadline ? (
              <Text style={styles.deadline}>Deadline · {formatDate(event.deadline)}</Text>
            ) : null}

            <View style={styles.statsRow}>
              <StatCard label="Contributors" value={String(summary.contributorCount)} />
              <StatCard label="Average" value={formatKes(summary.averageKes)} />
              <StatCard label="Highest" value={formatKes(summary.highestKes)} />
            </View>
          </View>

          {event.isOpen ? (
            <Button
              label="Contribute"
              onPress={() =>
                router.push({ pathname: '/event/[id]/contribute', params: { id: event.id } })
              }
            />
          ) : (
            <Text style={styles.closedNote}>This event is closed for contributions.</Text>
          )}

          <Text style={styles.sectionTitle}>
            Contributions ({contributions.length})
          </Text>
        </View>
      }
      ListEmptyComponent={
        <StateView
          kind="empty"
          title="No contributions yet"
          message="Be the first to contribute to this event."
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.background, justifyContent: 'center' },
  listContent: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  header: { gap: spacing.sm, marginBottom: spacing.lg },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: { ...typography.title, color: colors.textPrimary, flex: 1 },
  stateBadge: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
  },
  open: { borderColor: colors.success },
  closed: { borderColor: colors.border },
  stateText: { ...typography.label, textTransform: 'uppercase' },
  organizer: { ...typography.caption, color: colors.textSecondary },
  description: { ...typography.body, color: colors.textSecondary },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  collectedLabel: { ...typography.caption, color: colors.textSecondary },
  collectedAmount: { ...typography.amount, color: colors.primary },
  progressBlock: { gap: spacing.xs },
  progressLabel: { ...typography.caption, color: colors.textSecondary },
  deadline: { ...typography.caption, color: colors.warning },
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  closedNote: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  sectionTitle: {
    ...typography.heading,
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  separator: { height: spacing.sm },
});
