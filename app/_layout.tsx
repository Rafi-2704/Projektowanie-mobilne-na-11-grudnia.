import { Stack } from 'expo-router';
import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../src/components/ui/EventScoutUI';
import { useAuthStore } from '../src/store/useAuthStore';
import 'react-native-reanimated';
export default function RootLayout() {
  const restore = useAuthStore((state) => state.restore);

  // Restore the signed-in user saved in SQLite (no login needed after a restart).
  useEffect(() => {
    void restore();
  }, [restore]);

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
        <Stack.Screen name="place/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}
