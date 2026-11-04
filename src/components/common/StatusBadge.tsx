import { StyleSheet, Text, View } from 'react-native';

import type { PaymentStatus } from '@/domain/models';
import { colors, radii, spacing, typography } from '@/theme';

const STATUS_META: Record<PaymentStatus, { label: string; color: string }> = {
  success: { label: 'Confirmed', color: colors.success },
  pending: { label: 'Pending', color: colors.warning },
  initiated: { label: 'Initiated', color: colors.warning },
  processing: { label: 'Processing', color: colors.info },
  failed: { label: 'Failed', color: colors.danger },
  cancelled: { label: 'Cancelled', color: colors.textMuted },
  reversed: { label: 'Reversed', color: colors.textMuted },
};

export function StatusBadge({ status }: { status: PaymentStatus }) {
  const meta = STATUS_META[status] ?? { label: status, color: colors.textMuted };
  return (
    <View style={[styles.badge, { borderColor: meta.color }]}>
      <Text style={[styles.label, { color: meta.color }]}>{meta.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    alignSelf: 'flex-start',
  },
  label: { ...typography.label, textTransform: 'uppercase' },
});
