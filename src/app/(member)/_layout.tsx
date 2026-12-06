import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function MemberLayout() {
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
      <Stack.Screen name="join" options={{ title: 'Join event' }} />
      <Stack.Screen name="event/[id]/index" options={{ title: 'Event' }} />
      <Stack.Screen name="event/[id]/contribute" options={{ title: 'Contribute' }} />
      <Stack.Screen name="payment/[id]" options={{ title: 'Payment' }} />
      <Stack.Screen name="receipt/[id]" options={{ title: 'Receipt' }} />
    </Stack>
  );
}
