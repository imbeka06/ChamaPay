import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/common/Screen';
import { useSession } from '@/context/AuthContext';
import { DEV_EVENTS } from '@/domain/fixtures';
import { colors, radii, spacing, typography } from '@/theme';

export default function MemberDashboard() {
  const { session } = useSession();
  const openCount = DEV_EVENTS.filter((e) => e.isOpen).length;

  return (
    <Screen>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>
          Hi {session?.user.name.split(' ')[0] ?? 'there'} 👋
        </Text>
        <View style={styles.roleBadge}>
          <Text style={styles.roleBadgeText}>MEMBER</Text>
        </View>
      </View>

      <Text style={styles.subtitle}>
        This is your contributor home. The event dashboard, contribution form and
        receipts land in Phase 3.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Demo state</Text>
        <Text style={styles.cardText}>{DEV_EVENTS.length} demo events · {openCount} open</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  heading: { ...typography.title, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xl },
  roleBadge: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.teal,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  roleBadgeText: { ...typography.label, color: colors.teal },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  cardTitle: { ...typography.subheading, color: colors.textPrimary },
  cardText: { ...typography.body, color: colors.textSecondary },
});
