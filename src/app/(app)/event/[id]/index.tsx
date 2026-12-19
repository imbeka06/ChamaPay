import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/common/Button';
import { ProgressBar } from '@/components/common/ProgressBar';
import { StatCard } from '@/components/common/StatCard';
import { StateView } from '@/components/common/StateView';
import { ContributionListItem } from '@/components/contributions/ContributionListItem';
import { useSession } from '@/context/AuthContext';
import { eventClosedReason } from '@/domain/deadlines';
import {
  deleteEvent,
  getEventOverview,
  setEventOpen,
  voidContribution,
  type EventOverview,
} from '@/services/events';
import { reconcileEventPayments } from '@/services/payments';
import { buildWhatsAppSummary, exportLedgerCsv, shareText } from '@/services/share';
import { colors, radii, spacing, typography } from '@/theme';
import { formatKes } from '@/utils/format';
import { errorMessage } from '@/utils/errors';

type LoadState = 'loading' | 'ready' | 'error' | 'notfound';

export default function EventDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const [overview, setOverview] = useState<EventOverview | null>(null);
  const [state, setState] = useState<LoadState>(id ? 'loading' : 'notfound');
  const [copied, setCopied] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [busy, setBusy] = useState<'delete' | 'reconcile' | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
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
      void load();
    }, [load]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const copyInvite = async () => {
    const code = overview?.event.inviteCode;
    if (!code) return;
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const toggle = async (eventId: string, isOpen: boolean) => {
    setToggling(true);
    try {
      await setEventOpen(eventId, isOpen);
      await load();
    } catch (error) {
      Alert.alert('Could not update the event', errorMessage(error, 'Try again.'));
    } finally {
      setToggling(false);
    }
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
            onPress: () => void toggle(event.id, false),
          },
        ],
      );
    } else {
      void toggle(event.id, true);
    }
  };

  const handleDelete = () => {
    if (!overview || busy) return;
    const { event } = overview;
    Alert.alert(
      'Delete this event?',
      `“${event.title}” and all of its contributions will be removed. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusy('delete');
            try {
              await deleteEvent(event.id);
              router.back();
            } catch (error) {
              Alert.alert('Could not delete the event', errorMessage(error, 'Try again.'));
              setBusy(null);
            }
          },
        },
      ],
    );
  };

  const handleVoid = (contributionId: string, contributorName: string) => {
    Alert.alert(
      'Void this contribution?',
      `${contributorName}’s entry will be marked reversed and excluded from collected totals. The record is kept for audit.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Void',
          style: 'destructive',
          onPress: async () => {
            try {
              await voidContribution(contributionId, 'Voided by administrator');
              await load();
            } catch (error) {
              Alert.alert('Could not void the contribution', errorMessage(error, 'Try again.'));
            }
          },
        },
      ],
    );
  };

  const handleReconcile = async () => {
    if (!overview || busy) return;
    setBusy('reconcile');
    try {
      const summary = await reconcileEventPayments(overview.event.id);
      if (summary.checked === 0) {
        Alert.alert('Nothing to check', 'There are no unsettled M-Pesa payments.');
      } else {
        const payoutLine =
          (summary.payoutsPaid ?? 0) + (summary.payoutsProcessing ?? 0) + (summary.payoutsFailed ?? 0) > 0
            ? `\nPayouts: ${summary.payoutsPaid ?? 0} sent · ${summary.payoutsProcessing ?? 0} sending · ${summary.payoutsFailed ?? 0} failed.`
            : '';
        Alert.alert(
          'Payment check complete',
          `${summary.checked} checked · ${summary.confirmed} confirmed · ${summary.failed} failed · ${summary.stillPending} still pending.` +
            payoutLine +
            (summary.errors.length ? `\n\nIssues: ${summary.errors.join('; ')}` : ''),
        );
      }
      await load();
    } catch (error) {
      Alert.alert('Could not check payments', errorMessage(error, 'Try again.'));
    } finally {
      setBusy(null);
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
          <StateView kind="error" onRetry={() => void load()} />
        ) : (
          <StateView kind="empty" title="Event not found" message="This event may have been removed." />
        )}
      </View>
    );
  }

  const { event, contributions, summary } = overview;
  const isOrganiser = Boolean(event.createdBy) && event.createdBy === session?.user.id;
  const closedReason = eventClosedReason(event);
  const accepting = closedReason === null;

  return (
    <FlatList
      data={contributions}
      keyExtractor={(contribution) => contribution.id}
      renderItem={({ item }) => (
        <ContributionListItem
          contribution={item}
          onPress={
            item.status === 'success'
              ? () =>
                  router.push({ pathname: '/receipt/[id]', params: { id: item.id } })
              : undefined
          }
          action={
            !isOrganiser || item.status === 'reversed'
              ? undefined
              : {
                  label: 'Void',
                  onPress: () => handleVoid(item.id, item.contributorName),
                }
          }
        />
      )}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      contentContainerStyle={styles.listContent}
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

          {event.organizerName ? (
            <Text style={styles.organizer}>Organised by {event.organizerName}</Text>
          ) : null}
          {event.description ? (
            <Text style={styles.organizer}>{event.description}</Text>
          ) : null}

          {event.payoutMethod ? (
            <View style={styles.payoutCard}>
              <Text style={styles.payoutLabel}>Contributions go to</Text>
              {event.payoutMethod === 'mpesa' ? (
                <Text style={styles.payoutValue}>
                  M-Pesa · {event.payoutMpesaPhone ?? '—'}
                </Text>
              ) : event.payoutMethod === 'paybill' ? (
                <>
                  <Text style={styles.payoutValue}>
                    M-Pesa Paybill · {event.payoutPaybillNumber ?? '—'}
                  </Text>
                  {event.payoutPaybillAccount ? (
                    <Text style={styles.payoutDetail}>
                      Account {event.payoutPaybillAccount}
                    </Text>
                  ) : null}
                </>
              ) : event.payoutMethod === 'till' ? (
                <Text style={styles.payoutValue}>
                  M-Pesa Till · {event.payoutTillNumber ?? '—'}
                </Text>
              ) : (
                <>
                  <Text style={styles.payoutValue}>
                    {event.payoutBankName ?? 'Bank'}
                  </Text>
                  <Text style={styles.payoutDetail}>
                    {event.payoutBankAccountName ?? '—'}
                  </Text>
                  <Text style={styles.payoutDetail}>
                    A/C {event.payoutBankAccountNumber ?? '—'}
                  </Text>
                </>
              )}
            </View>
          ) : null}

          {accepting ? (
            <Button
              label="Contribute"
              onPress={() =>
                router.push({ pathname: '/event/[id]/contribute', params: { id: event.id } })
              }
            />
          ) : (
            <Text style={styles.closedNote}>
              {closedReason === 'expired'
                ? 'This event has passed its deadline.'
                : 'This event is closed for contributions.'}
            </Text>
          )}

          {isOrganiser && event.inviteCode ? (
            <PressableRow onPress={copyInvite}>
              <View style={styles.inviteLeft}>
                <Text style={styles.inviteLabel}>Invite code</Text>
                <Text style={styles.inviteCode}>{event.inviteCode}</Text>
              </View>
              <Text style={styles.inviteAction}>{copied ? 'Copied!' : 'Copy'}</Text>
            </PressableRow>
          ) : null}

          {isOrganiser ? (
          <View style={styles.actions}>
            <Button
              label="Record manual contribution"
              onPress={() =>
                router.push({ pathname: '/event/[id]/manual', params: { id: event.id } })
              }
            />
            <Button
              label="Edit event"
              variant="secondary"
              onPress={() =>
                router.push({ pathname: '/event/[id]/edit', params: { id: event.id } })
              }
            />
            <Button
              label={event.isOpen ? 'Close event' : 'Open event'}
              variant="secondary"
              onPress={handleToggle}
              loading={toggling}
            />
            <Button
              label="Check pending payments"
              variant="secondary"
              onPress={handleReconcile}
              loading={busy === 'reconcile'}
            />
            <Button label="WhatsApp summary" variant="secondary" onPress={handleWhatsApp} />
            <Button label="Export ledger (CSV)" variant="secondary" onPress={handleExport} />
            <Button
              label="Delete event"
              variant="ghost"
              onPress={handleDelete}
              loading={busy === 'delete'}
            />
          </View>
          ) : null}

          <Text style={styles.sectionTitle}>Contributions ({contributions.length})</Text>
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
  organizer: { ...typography.caption, color: colors.textSecondary },
  closedNote: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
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
  payoutCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 2,
  },
  payoutLabel: { ...typography.caption, color: colors.textSecondary },
  payoutValue: { ...typography.bodyMedium, color: colors.textPrimary },
  payoutDetail: { ...typography.caption, color: colors.textSecondary },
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
