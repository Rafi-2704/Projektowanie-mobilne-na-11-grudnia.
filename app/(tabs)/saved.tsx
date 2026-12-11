import React, { useMemo } from 'react';
import { FlatList, Text } from 'react-native';
import { router } from 'expo-router';
import { Screen, Header, POICard, colors } from '../../src/components/ui/EventScoutUI';
import { useAuthStore } from '../../src/store/useAuthStore';
import { usePoiStore } from '../../src/store/usePoiStore';
export default function SavedScreen() {
  const { pois, savedIds, discoveredIds, toggleSaved } = usePoiStore();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const saved = useMemo(() => pois.filter((p) => savedIds.includes(p.id)), [pois, savedIds]);
  return (
    <Screen>
      <Header eyebrow="Twoja kolekcja" title="Zapisane" />
      <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 18 }}>
        Miejsca, do których chcesz wrócić.
      </Text>
      <FlatList
        data={saved}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <POICard
            poi={item}
            saved
            discovered={discoveredIds.includes(item.id)}
            revealed={discoveredIds.includes(item.id)}
            distanceLabel={null}
            onPress={() => router.push({ pathname: '/place/[id]', params: { id: item.id } })}
            onSave={() => userId && toggleSaved(userId, item.id)}
          />
        )}
        ListEmptyComponent={
          <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 60, lineHeight: 22 }}>
            {'Nie masz jeszcze zapisanych miejsc.\nDodaj je ikoną ♡ na karcie atrakcji.'}
          </Text>
        }
        contentContainerStyle={{ paddingBottom: 30 }}
      />
    </Screen>
  );
}
