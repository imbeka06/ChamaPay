import { Pressable, StyleSheet, Text, View } from 'react-native';

import { StatusBadge } from '@/components/common/StatusBadge';
import type { Contribution, ContributionMethod } from '@/domain/models';
import { maskPhone } from '@/domain/validation';
import { colors, radii, spacing, typography } from '@/theme';
import { formatDate, formatKes } from '@/utils/format';

const METHOD_LABEL: Record<ContributionMethod, string> = {
  mpesa: 'M-Pesa',
  cash: 'Cash',
  bank: 'Bank',
};

interface ContributionListItemProps {
  contribution: Contribution;
  /** When provided, a confirmed contribution opens this (e.g. its receipt). */
  onPress?: () => void;
  /** Optional admin action shown under the amount (e.g. Void). */
  action?: { label: string; onPress: () => void };
}

export function ContributionListItem({
  contribution,
  onPress,
  action,
}: ContributionListItemProps) {
  const body = (
    <View style={styles.row}>
      <View style={styles.left}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {contribution.contributorName}
          </Text>
          {contribution.isManual ? <Text style={styles.manual}>manual</Text> : null}
        </View>
        <Text style={styles.detail}>
          {METHOD_LABEL[contribution.method]} · {maskPhone(contribution.phone)} ·{' '}
          {formatDate(contribution.createdAt)}
        </Text>
        {contribution.failureReason ? (
          <Text style={styles.reason} numberOfLines={2}>
            {contribution.failureReason}
          </Text>
        ) : null}
        {payoutLine(contribution) ? (
          <Text
            style={[
              styles.payoutNote,
              contribution.payoutStatus === 'failed' && styles.payoutFailed,
            ]}
            numberOfLines={3}
          >
            {payoutLine(contribution)}
          </Text>
        ) : null}
        {action ? (
          <Pressable
            accessibilityRole="button"
            onPress={action.onPress}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Text style={styles.actionLabel}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.right}>
        <Text style={styles.amount}>{formatKes(contribution.amountKes)}</Text>
        <StatusBadge status={contribution.status} />
      </View>
    </View>
  );

  if (!onPress) return <View style={styles.item}>{body}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

function payoutLine(contribution: Contribution): string | null {
  if (contribution.status !== 'success' || contribution.isManual) return null;
  if (contribution.method !== 'mpesa') return null;
  if (!contribution.payoutStatus) return null;
  switch (contribution.payoutStatus) {
    case 'success':
      return 'Payout sent to organiser';
    case 'processing':
      return 'Payout sending to organiser…';
    case 'pending':
    case 'awaiting_details':
      return 'Payout waiting for the organiser’s payout details';
    case 'failed':
      return `Payout failed${contribution.payoutFailureReason ? `: ${contribution.payoutFailureReason}` : ''}`;
    default:
      return null;
  }
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  pressed: { opacity: 0.7 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  left: { flex: 1, minWidth: 0, gap: spacing.xs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { ...typography.bodyMedium, color: colors.textPrimary, flexShrink: 1 },
  manual: {
    ...typography.label,
    color: colors.warning,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
  detail: { ...typography.caption, color: colors.textSecondary },
  reason: { ...typography.caption, color: colors.danger },
  payoutNote: { ...typography.caption, color: colors.success },
  payoutFailed: { color: colors.danger },
  action: { alignSelf: 'flex-start', marginTop: spacing.xs },
  actionLabel: { ...typography.label, color: colors.danger },
  right: { alignItems: 'flex-end', gap: spacing.xs },
  amount: { ...typography.bodyMedium, color: colors.textPrimary },
});
