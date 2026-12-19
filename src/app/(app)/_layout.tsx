import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function AppLayout() {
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
      <Stack.Screen name="join" options={{ title: 'Join a group' }} />
      <Stack.Screen name="event/new" options={{ title: 'New group event' }} />
      <Stack.Screen name="event/[id]/index" options={{ title: 'Group event' }} />
      <Stack.Screen name="event/[id]/edit" options={{ title: 'Edit event' }} />
      <Stack.Screen name="event/[id]/manual" options={{ title: 'Manual contribution' }} />
      <Stack.Screen name="event/[id]/contribute" options={{ title: 'Contribute' }} />
      <Stack.Screen name="payment/[id]" options={{ title: 'Payment' }} />
      <Stack.Screen name="receipt/[id]" options={{ title: 'Receipt' }} />
    </Stack>
  );
}
