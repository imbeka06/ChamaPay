import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { ProgressBar } from '@/components/common/ProgressBar';
import { StatCard } from '@/components/common/StatCard';
import { StateView } from '@/components/common/StateView';
import { ContributionListItem } from '@/components/contributions/ContributionListItem';
import {
  getEventOverview,
  setEventOpen,
  type EventOverview,
} from '@/services/events';
import { buildWhatsAppSummary, exportLedgerCsv, shareText } from '@/services/share';
import { colors, radii, spacing, typography } from '@/theme';
import { formatKes } from '@/utils/format';

type LoadState = 'loading' | 'ready' | 'error' | 'notfound';

export default function ManageEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [overview, setOverview] = useState<EventOverview | null>(null);
  const [state, setState] = useState<LoadState>(id ? 'loading' : 'notfound');
  const [copied, setCopied] = useState(false);
  const [toggling, setToggling] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    getEventOverview(id)
      .then((data) => {
        if (!data) {
          setOverview(null);
          setState('notfound');
          return;
        }
        setOverview(data);
        setState('ready');
      })
      .catch(() => {
        setState('error');
      });
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const copyInvite = async () => {
    const code = overview?.event.inviteCode;
    if (!code) return;
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleToggle = () => {
    if (!overview) return;
    const { event } = overview;
    if (event.isOpen) {
      Alert.alert(
        'Close this event?',
        'Members will no longer be able to contribute. You can reopen it later.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Close event',
            style: 'destructive',
            onPress: () => toggle(event.id, false),
          },
        ],
      );
    } else {
      toggle(event.id, true);
    }
  };

  const toggle = async (eventId: string, isOpen: boolean) => {
    setToggling(true);
    try {
      await setEventOpen(eventId, isOpen);
      load();
    } finally {
      setToggling(false);
    }
  };

  const handleWhatsApp = async () => {
    if (!overview) return;
    try {
      await shareText(buildWhatsAppSummary(overview.event, overview));
    } catch {
      /* user cancelled or no share target */
    }
  };

  const handleExport = async () => {
    if (!overview) return;
    try {
      await exportLedgerCsv(overview.event, overview.contributions);
    } catch {
      Alert.alert('Export failed', 'Could not export the ledger.');
    }
  };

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

          <View style={styles.summaryCard}>
            <Text style={styles.collectedLabel}>Collected</Text>
            <Text style={styles.collectedAmount}>{formatKes(summary.confirmedTotalKes)}</Text>
            {summary.hasTarget ? (
              <View style={styles.progressBlock}>
                <ProgressBar value={summary.progressPercent ?? 0} />
                <Text style={styles.progressLabel}>
                  {summary.progressPercent ?? 0}% of {formatKes(event.targetKes ?? 0)}
                </Text>
              </View>
            ) : null}
            <View style={styles.statsRow}>
              <StatCard label="Contributors" value={String(summary.contributorCount)} />
              <StatCard label="Average" value={formatKes(summary.averageKes)} />
              <StatCard label="Highest" value={formatKes(summary.highestKes)} />
            </View>
          </View>

          {event.inviteCode ? (
            <PressableRow onPress={copyInvite}>
              <View style={styles.inviteLeft}>
                <Text style={styles.inviteLabel}>Invite code</Text>
                <Text style={styles.inviteCode}>{event.inviteCode}</Text>
              </View>
              <Text style={styles.inviteAction}>{copied ? 'Copied!' : 'Copy'}</Text>
            </PressableRow>
          ) : null}

          <View style={styles.actions}>
            <Button
              label="Record manual contribution"
              onPress={() =>
                router.push({ pathname: '/event/[id]/manual', params: { id: event.id } })
              }
            />
            <Button
              label={event.isOpen ? 'Close event' : 'Open event'}
              variant="secondary"
              onPress={handleToggle}
              loading={toggling}
            />
            <Button label="WhatsApp summary" variant="secondary" onPress={handleWhatsApp} />
            <Button label="Export ledger (CSV)" variant="secondary" onPress={handleExport} />
          </View>

          <Text style={styles.sectionTitle}>Contributions ({contributions.length})</Text>
        </View>
      }
      ListEmptyComponent={
        <StateView
          kind="empty"
          title="No contributions yet"
          message="Record a manual contribution or share the invite code."
        />
      }
    />
  );
}

function PressableRow({
  children,
  onPress,
}: {
  children: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.inviteRow, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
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
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  inviteRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  inviteLeft: { gap: 2 },
  inviteLabel: { ...typography.caption, color: colors.textSecondary },
  inviteCode: { ...typography.heading, color: colors.teal },
  inviteAction: { ...typography.bodyMedium, color: colors.primary },
  pressed: { opacity: 0.7 },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
  sectionTitle: {
    ...typography.heading,
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  separator: { height: spacing.sm },
});
