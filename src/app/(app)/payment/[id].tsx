import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { StateView } from '@/components/common/StateView';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { Contribution } from '@/domain/models';
import {
  canRetryPayment,
  isAwaitingPayment,
  isConfirmedPayment,
  paymentGuidance,
} from '@/domain/payments';
import { getContribution } from '@/services/events';
import {
  getPaymentConfig,
  initiateMpesaPayment,
  verifyMpesaPayment,
} from '@/services/payments';
import { colors, radii, spacing, typography } from '@/theme';
import { formatKes } from '@/utils/format';
import { errorMessage } from '@/utils/errors';

type LoadState = 'loading' | 'ready' | 'notfound' | 'error';

const POLL_INTERVAL_MS = 5000;

export default function PaymentStatusScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [contribution, setContribution] = useState<Contribution | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [state, setState] = useState<LoadState>(id ? 'loading' : 'notfound');
  const [checking, setChecking] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const polling = useRef(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [next, config] = await Promise.all([
        getContribution(id),
        getPaymentConfig(),
      ]);
      setConfigured(config.configured);
      if (!next) {
        setContribution(null);
        setState('notfound');
        return;
      }
      setContribution(next);
      setState('ready');
    } catch {
      setState('error');
    }
  }, [id]);

  const verify = useCallback(async () => {
    if (!id || polling.current) return;
    polling.current = true;
    setChecking(true);
    try {
      await verifyMpesaPayment(id);
      await load();
      setNote(null);
    } catch (error) {
      setNote(errorMessage(error, 'Could not check the payment yet.'));
    } finally {
      polling.current = false;
      setChecking(false);
    }
  }, [id, load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Check the provider once as soon as the screen opens: a payment that was
  // already approved must show as confirmed without waiting for a tap or poll.
  const checkedOnOpen = useRef(false);
  useEffect(() => {
    if (checkedOnOpen.current) return;
    if (!configured || !contribution) return;
    if (!isAwaitingPayment(contribution.status)) return;
    if (!contribution.paymentReference) return;
    checkedOnOpen.current = true;
    const timer = setTimeout(() => {
      void verify();
    }, 0);
    return () => clearTimeout(timer);
  }, [configured, contribution, verify]);

  // Poll only while the provider outcome is still unknown.
  useEffect(() => {
    if (!configured || !contribution) return;
    if (!isAwaitingPayment(contribution.status)) return;
    if (!contribution.paymentReference) return;

    const timer = setInterval(() => {
      void verify();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [configured, contribution, verify]);

  const handleRetry = async () => {
    if (!id || retrying) return;
    setRetrying(true);
    setNote(null);
    try {
      await initiateMpesaPayment(id);
      await load();
    } catch (error) {
      setNote(errorMessage(error, 'Could not send the M-Pesa prompt. Try again.'));
      // The attempt may have already been paid or still be live; refresh first.
      await load();
    } finally {
      setRetrying(false);
    }
  };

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
        <StateView kind="error" onRetry={load} />
      </View>
    );
  }

  if (state === 'notfound' || !contribution) {
    return (
      <View style={styles.center}>
        <StateView
          kind="empty"
          title="Contribution not found"
          message="It may have been removed, or you may not have access to this event."
        />
      </View>
    );
  }

  const guidance = paymentGuidance(contribution.status);
  const awaiting = isAwaitingPayment(contribution.status);
  const confirmed = isConfirmedPayment(contribution.status);

  return (
    <Screen scroll>
      <View style={styles.card}>
        <StatusBadge status={contribution.status} />

        <View style={styles.iconWrap}>
          {confirmed ? (
            <CheckCircle2 size={44} color={colors.success} />
          ) : contribution.status === 'failed' || contribution.status === 'reversed' ? (
            <XCircle size={44} color={colors.danger} />
          ) : (
            <Clock size={44} color={colors.warning} />
          )}
        </View>

        <Text style={styles.title}>{guidance.title}</Text>
        <Text style={styles.message}>{guidance.message}</Text>

        {contribution.failureReason ? (
          <Text style={styles.reason}>{contribution.failureReason}</Text>
        ) : null}

        <View style={styles.divider} />

        <Row label="Amount" value={formatKes(contribution.amountKes)} />
        <Row label="Event" value={contribution.contributorName} />
        {contribution.mpesaReceipt ? (
          <Row label="M-Pesa receipt" value={contribution.mpesaReceipt} />
        ) : null}
        {contribution.paymentReference ? (
          <Row label="Reference" value={contribution.paymentReference} />
        ) : null}
      </View>

      {configured === false ? (
        <Text style={styles.note}>
          Payments are not switched on for this deployment yet. Your contribution is
          saved as pending and will be confirmed once M-Pesa is live.
        </Text>
      ) : null}

      {note ? <Text style={styles.note}>{note}</Text> : null}

      <View style={styles.actions}>
        {confirmed ? (
          <Button
            label="View receipt"
            onPress={() =>
              router.replace({ pathname: '/receipt/[id]', params: { id: contribution.id } })
            }
          />
        ) : null}

        {awaiting && configured ? (
          <Button
            label="I've paid — check status"
            variant="secondary"
            onPress={verify}
            loading={checking}
          />
        ) : null}

        {!confirmed && canRetryPayment(contribution.status) && configured ? (
          <Button
            label={contribution.status === 'failed' ? 'Try again' : 'Send M-Pesa prompt'}
            onPress={handleRetry}
            loading={retrying}
          />
        ) : null}

        {!confirmed ? (
          <Button
            label="Back to event"
            variant="ghost"
            onPress={() =>
              router.replace({
                pathname: '/event/[id]',
                params: { id: contribution.eventId },
              })
            }
          />
        ) : null}
      </View>

      {awaiting && configured ? (
        <View style={styles.pollingRow}>
          <RefreshCw size={14} color={colors.textMuted} />
          <Text style={styles.pollingText}>Checking automatically every few seconds…</Text>
        </View>
      ) : null}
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
    alignItems: 'center',
  },
  iconWrap: { marginVertical: spacing.sm },
  title: { ...typography.title, color: colors.textPrimary, textAlign: 'center' },
  message: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  reason: { ...typography.caption, color: colors.danger, textAlign: 'center' },
  divider: { height: 1, backgroundColor: colors.border, alignSelf: 'stretch', marginVertical: spacing.sm },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    gap: spacing.md,
  },
  rowLabel: { ...typography.caption, color: colors.textSecondary },
  rowValue: { ...typography.bodyMedium, color: colors.textPrimary, flexShrink: 1, textAlign: 'right' },
  note: {
    ...typography.caption,
    color: colors.warning,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  actions: { gap: spacing.sm, marginTop: spacing.xl },
  pollingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  pollingText: { ...typography.caption, color: colors.textMuted },
});
