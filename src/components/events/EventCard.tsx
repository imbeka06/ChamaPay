import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressBar } from '@/components/common/ProgressBar';
import { useSession } from '@/context/AuthContext';
import type { EventOverview } from '@/services/events';
import { colors, radii, spacing, typography } from '@/theme';
import { formatKes } from '@/utils/format';

export function EventCard({ overview }: { overview: EventOverview }) {
  const { session } = useSession();
  const { event, summary } = overview;
  const organises = Boolean(event.createdBy) && event.createdBy === session?.user.id;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: '/event/[id]', params: { id: event.id } })
      }
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <Text style={styles.title} numberOfLines={1}>
          {event.title}
        </Text>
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
        <Text style={styles.organizer} numberOfLines={1}>
          by {event.organizerName}
        </Text>
      ) : null}

      {summary.hasTarget ? (
        <View style={styles.progressBlock}>
          <View style={styles.amountRow}>
            <Text style={styles.collected}>{formatKes(summary.confirmedTotalKes)}</Text>
            <Text style={styles.target}>of {formatKes(event.targetKes ?? 0)}</Text>
          </View>
          <ProgressBar value={summary.progressPercent ?? 0} />
        </View>
      ) : (
        <Text style={styles.collected}>
          {formatKes(summary.confirmedTotalKes)} collected
        </Text>
      )}

      <View style={styles.metaRow}>
        <Text style={styles.meta}>
          {organises ? 'You organise · ' : 'Joined · '}
          {summary.contributorCount} contributor{summary.contributorCount === 1 ? '' : 's'}
        </Text>
        <ChevronRight size={18} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  pressed: { opacity: 0.7 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: { ...typography.subheading, color: colors.textPrimary, flex: 1 },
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
  progressBlock: { gap: spacing.xs },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  collected: { ...typography.heading, color: colors.textPrimary },
  target: { ...typography.caption, color: colors.textSecondary },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  meta: { ...typography.caption, color: colors.textMuted },
});
