import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function AdminLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.textPrimary,
        headerTitleStyle: { color: colors.textPrimary },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="event/new" options={{ title: 'New event' }} />
      <Stack.Screen name="event/[id]/index" options={{ title: 'Manage event' }} />
      <Stack.Screen name="event/[id]/edit" options={{ title: 'Edit event' }} />
      <Stack.Screen name="event/[id]/manual" options={{ title: 'Manual contribution' }} />
    </Stack>
  );
}
