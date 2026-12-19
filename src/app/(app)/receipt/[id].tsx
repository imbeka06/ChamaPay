import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/common/Screen';
import { StatusBadge } from '@/components/common/StatusBadge';
import { StateView } from '@/components/common/StateView';
import type { Contribution, Event } from '@/domain/models';
import { maskPhone } from '@/domain/validation';
import { getContribution, getEvent } from '@/services/events';
import { colors, radii, spacing, typography } from '@/theme';
import { formatDateTime, formatKes } from '@/utils/format';

type LoadState = 'loading' | 'ready' | 'error' | 'notfound' | 'notconfirmed';

export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [contribution, setContribution] = useState<Contribution | null>(null);
  const [event, setEvent] = useState<Event | null>(null);
  const [state, setState] = useState<LoadState>(id ? 'loading' : 'notfound');

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const next = await getContribution(id);
      if (!next) {
        setState('notfound');
        return;
      }
      if (next.status !== 'success') {
        setContribution(next);
        setState('notconfirmed');
        return;
      }
      const parent = await getEvent(next.eventId);
      setContribution(next);
      setEvent(parent);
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

  const retry = useCallback(() => {
    setState('loading');
    void load();
  }, [load]);

  if (state === 'loading') {
    return (
      <View style={styles.center}>
        <StateView kind="loading" />
      </View>
    );
  }

  if (state === 'error') {
    return (
      <View style={styles.center}>
        <StateView kind="error" onRetry={retry} />
      </View>
    );
  }

  if (state === 'notfound') {
    return (
      <View style={styles.center}>
        <StateView kind="empty" title="Receipt not found" />
      </View>
    );
  }

  if (state === 'notconfirmed' || !contribution) {
    return (
      <View style={styles.center}>
        <StateView
          kind="empty"
          title="No confirmed receipt"
          message="A receipt is only available once the payment has been confirmed. Pending or failed contributions do not generate one."
        />
      </View>
    );
  }

  return (
    <Screen scroll>
      <View style={styles.receipt}>
        <View style={styles.brand}>
          <ShieldCheck size={24} color={colors.primary} />
          <Text style={styles.wordmark}>ChamaPay</Text>
        </View>

        <StatusBadge status={contribution.status} />

        <Text style={styles.amount}>{formatKes(contribution.amountKes)}</Text>

        <View style={styles.divider} />

        <Row label="Contributor" value={contribution.contributorName} />
        <Row label="Phone" value={maskPhone(contribution.phone)} />
        <Row label="Event" value={event?.title ?? '—'} />
        <Row label="Method" value={contribution.method === 'mpesa' ? 'M-Pesa' : contribution.method} />
        <Row label="Recorded" value={formatDateTime(contribution.createdAt)} />
        {contribution.paidAt ? (
          <Row label="Confirmed" value={formatDateTime(contribution.paidAt)} />
        ) : null}
        {contribution.mpesaReceipt ? (
          <Row label="M-Pesa receipt" value={contribution.mpesaReceipt} />
        ) : null}
        {contribution.reference ? (
          <Row label="Reference" value={contribution.reference} />
        ) : null}

        <Text style={styles.footnote}>
          This receipt reflects a payment confirmed by the provider. Always verify
          against your M-Pesa message.
        </Text>
      </View>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.background, justifyContent: 'center' },
  receipt: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  wordmark: { ...typography.heading, color: colors.textPrimary },
  amount: { ...typography.display, color: colors.primary, textAlign: 'center' },
  divider: { height: 1, backgroundColor: colors.border },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  rowLabel: { ...typography.caption, color: colors.textSecondary },
  rowValue: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    textAlign: 'right',
    flexShrink: 1,
  },
  footnote: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm },
});
