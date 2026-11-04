import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/common/Screen';
import { useSession } from '@/context/AuthContext';
import { DEV_EVENTS } from '@/domain/fixtures';
import { colors, radii, spacing, typography } from '@/theme';

export default function AdminHome() {
  const { session } = useSession();

  return (
    <Screen>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Events</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.roleBadgeText}>ADMIN</Text>
        </View>
      </View>

      <Text style={styles.subtitle}>
        Signed in as {session?.user.name}. Create events, record manual contributions,
        open/close events, and export ledgers — arriving in Phase 4.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Demo state</Text>
        <Text style={styles.cardText}>{DEV_EVENTS.length} demo events</Text>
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
    borderColor: colors.primary,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  roleBadgeText: { ...typography.label, color: colors.primary },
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
