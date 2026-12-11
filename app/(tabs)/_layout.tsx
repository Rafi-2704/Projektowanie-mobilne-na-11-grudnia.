import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { colors } from '../../src/components/ui/EventScoutUI';
import { useAuthStore } from '../../src/store/useAuthStore';
const icons: Record<string, string> = {
  index: '⌕',
  map: '⌖',
  transport: '⇄',
  saved: '♡',
  profile: '◉',
};
export default function TabLayout() {
  const status = useAuthStore((state) => state.status);

  // The game is available only to a signed-in user.
  if (status === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <ActivityIndicator color={colors.green} />
      </View>
    );
  }
  if (status === 'signedOut') {
    return <Redirect href="/login" />;
  }

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: '#718399',
        tabBarStyle: {
          backgroundColor: '#0B1828',
          borderTopColor: '#26394D',
          height: 70,
          paddingTop: 8,
          paddingBottom: 10,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
        tabBarIcon: ({ color }) => (
          <Text style={{ fontSize: 23, color }}>{icons[route.name] || '•'}</Text>
        ),
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Odkrywaj' }} />
      <Tabs.Screen name="map" options={{ title: 'Mapa' }} />
      <Tabs.Screen name="transport" options={{ title: 'Transport' }} />
      <Tabs.Screen name="saved" options={{ title: 'Zapisane' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
      <Tabs.Screen name="two" options={{ href: null }} />
    </Tabs>
  );
}
