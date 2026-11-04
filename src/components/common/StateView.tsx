import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

interface StateViewProps {
  kind: 'loading' | 'empty' | 'error';
  title?: string;
  message?: string;
  onRetry?: () => void;
}

const DEFAULTS: Record<StateViewProps['kind'], { title: string; message: string }> = {
  loading: { title: 'Loading…', message: '' },
  empty: { title: 'Nothing here yet', message: '' },
  error: { title: 'Something went wrong', message: 'Please try again.' },
};

export function StateView({ kind, title, message, onRetry }: StateViewProps) {
  const defaults = DEFAULTS[kind];

  if (kind === 'loading') {
    return (
      <View style={styles.wrapper}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.title}>{title ?? defaults.title}</Text>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <Text style={styles.title}>{title ?? defaults.title}</Text>
      {message || defaults.message ? (
        <Text style={styles.message}>{message ?? defaults.message}</Text>
      ) : null}
      {kind === 'error' && onRetry ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
        >
          <Text style={styles.retryLabel}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxxl,
    gap: spacing.sm,
  },
  title: { ...typography.subheading, color: colors.textPrimary, textAlign: 'center' },
  message: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  retry: {
    marginTop: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  retryPressed: { opacity: 0.6 },
  retryLabel: { ...typography.bodyMedium, color: colors.primary },
});
