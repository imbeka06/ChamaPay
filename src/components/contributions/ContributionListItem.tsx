import { router } from 'expo-router';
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

export function ContributionListItem({ contribution }: { contribution: Contribution }) {
  const confirmed = contribution.status === 'success';

  const body = (
    <View style={styles.row}>
      <View style={styles.left}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {contribution.contributorName}
          </Text>
          {contribution.isManual ? (
            <Text style={styles.manual}>manual</Text>
          ) : null}
        </View>
        <Text style={styles.detail}>
          {METHOD_LABEL[contribution.method]} · {maskPhone(contribution.phone)} ·{' '}
          {formatDate(contribution.createdAt)}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={styles.amount}>{formatKes(contribution.amountKes)}</Text>
        <StatusBadge status={contribution.status} />
      </View>
    </View>
  );

  // Only provider-confirmed contributions open a receipt (GUIDELINES §4.7).
  if (!confirmed) {
    return <View style={styles.item}>{body}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: '/receipt/[id]', params: { id: contribution.id } })
      }
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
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
  right: { alignItems: 'flex-end', gap: spacing.xs },
  amount: { ...typography.bodyMedium, color: colors.textPrimary },
});
