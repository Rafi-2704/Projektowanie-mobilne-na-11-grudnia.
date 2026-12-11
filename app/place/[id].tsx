import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, categoryLabel, colors } from '../../src/components/ui/EventScoutUI';
import { useAuthStore } from '../../src/store/useAuthStore';
import { usePoiStore } from '../../src/store/usePoiStore';
import { ExpoLocationService } from '../../src/infrastructure/location/ExpoLocationService';
import { calculateDistanceInMeters } from '../../src/domain/utils/distanceCalculator';
import type { Coordinates } from '../../src/domain/entities/POI';
import {
  formatDistance,
  HIDDEN_POI_NAME,
  isPoiRevealed,
  REVEAL_RADIUS_METERS,
} from '../../src/domain/utils/fogOfWar';

const locationService = new ExpoLocationService();
export default function PlaceDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pois, savedIds, discoveredIds, toggleSaved, discoverOptimistic } = usePoiStore();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const poi = pois.find((item) => item.id === id);
  const [position, setPosition] = useState<Coordinates | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let mounted = true;
    locationService
      .watchPosition(
        (next) => {
          if (mounted) {
            setPosition(next);
            setLocationError(null);
          }
        },
        (error) => {
          if (mounted) setLocationError(error.message);
        },
      )
      .then((unsubscribe) => {
        if (mounted) stop = unsubscribe;
        else unsubscribe();
      })
      .catch((error: unknown) => {
        if (mounted)
          setLocationError(error instanceof Error ? error.message : 'Brak dostępu do GPS.');
      });
    return () => {
      mounted = false;
      stop?.();
    };
  }, []);
  const distance = useMemo(
    () =>
      position && poi
        ? calculateDistanceInMeters(
            position.latitude,
            position.longitude,
            poi.coordinates.latitude,
            poi.coordinates.longitude,
          )
        : null,
    [position, poi],
  );
  if (!poi)
    return (
      <Screen>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: colors.green, paddingVertical: 20 }}>← Wróć</Text>
        </Pressable>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>
          Nie znaleziono miejsca
        </Text>
        <Text style={{ color: colors.muted, marginTop: 8 }}>
          Wróć do listy i wybierz inne miejsce.
        </Text>
      </Screen>
    );
  const discovered = discoveredIds.includes(poi.id);
  const unlocked = isPoiRevealed(distance, discovered);
  const distanceLabel = distance === null ? 'Oczekiwanie na GPS' : formatDistance(distance);
  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => router.back()} style={s.back}>
          <Text style={{ color: colors.green, fontWeight: '800' }}>← Wróć</Text>
        </Pressable>
        <View style={s.art}>
          <Text style={{ fontSize: 64 }}>
            {poi.category === 'NATURE' ? '🌳' : poi.category === 'VIEWPOINT' ? '🌄' : '🏛️'}
          </Text>
          <Text style={s.artLabel}>EVENTSCOUT DISCOVERY</Text>
        </View>
        <Text style={s.category}>{categoryLabel(poi.category)}</Text>
        <Text style={s.title}>{unlocked ? poi.name : HIDDEN_POI_NAME}</Text>
        {!unlocked ? (
          <View style={s.fog}>
            <Text style={s.fogIcon}>🌫️</Text>
            <Text style={s.fogTitle}>Mgła wojny</Text>
            <Text style={s.fogText}>
              Podejdź do obiektu na odległość maksymalnie {REVEAL_RADIUS_METERS} metrów, aby odkryć
              jego opis i wskazówki.
            </Text>
            <Text style={s.distance}>⌖ {distanceLabel} od celu</Text>
            {locationError ? <Text style={s.error}>{locationError}</Text> : null}
            {distance === null ? (
              <ActivityIndicator color={colors.green} style={{ marginTop: 12 }} />
            ) : null}
          </View>
        ) : (
          <>
            <Text style={s.description}>{poi.description}</Text>
            <View style={s.meta}>
              <View>
                <Text style={s.metaValue}>+{poi.xpReward}</Text>
                <Text style={s.metaLabel}>PUNKTY XP</Text>
              </View>
              <View>
                <Text style={s.metaValue}>{distanceLabel}</Text>
                <Text style={s.metaLabel}>ODLEGŁOŚĆ</Text>
              </View>
              <View>
                <Text style={s.metaValue}>{REVEAL_RADIUS_METERS} m</Text>
                <Text style={s.metaLabel}>ZASIĘG QUESTU</Text>
              </View>
            </View>
          </>
        )}
        <Pressable
          disabled={!unlocked || discovered || busy}
          style={[s.primary, (!unlocked || discovered || busy) && s.disabled, discovered && s.done]}
          onPress={async () => {
            if (!userId) return;
            setBusy(true);
            const saved = await discoverOptimistic(userId, poi.id);
            setBusy(false);
            if (saved)
              Alert.alert('Miejsce odkryte!', `Dodano ${poi.xpReward} XP do Twojej przygody.`);
            else
              Alert.alert(
                'Nie można odkryć miejsca',
                'Podejdź bliżej (maksymalnie 25 m), sprawdź GPS i spróbuj ponownie.',
              );
          }}
        >
          <Text style={s.primaryText}>
            {busy
              ? 'Zapisywanie…'
              : discovered
                ? '✓  Miejsce odkryte'
                : unlocked
                  ? `Odkryj miejsce  ·  +${poi.xpReward} XP`
                  : 'Podejdź bliżej, aby odkryć'}
          </Text>
        </Pressable>
        <Pressable style={s.secondary} onPress={() => userId && toggleSaved(userId, poi.id)}>
          <Text style={s.secondaryText}>
            {savedIds.includes(poi.id) ? '♥  Usuń z zapisanych' : '♡  Zapisz na później'}
          </Text>
        </Pressable>
        <Text style={s.note}>
          Pozycja GPS jest sprawdzana ponownie podczas zapisu odkrycia. Postęp jest przechowywany
          lokalnie w SQLite.
        </Text>
      </ScrollView>
    </Screen>
  );
}
const s = StyleSheet.create({
  back: { paddingVertical: 12, marginBottom: 8 },
  art: {
    height: 160,
    borderRadius: 24,
    backgroundColor: '#17382F',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 23,
  },
  artLabel: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    color: colors.green,
    marginTop: 14,
  },
  category: { fontSize: 10, fontWeight: '900', letterSpacing: 1.5, color: colors.green },
  title: { fontSize: 28, fontWeight: '900', lineHeight: 34, color: colors.text, marginTop: 8 },
  description: { fontSize: 14, lineHeight: 22, color: colors.muted, marginTop: 13 },
  fog: {
    marginTop: 18,
    padding: 20,
    borderRadius: 20,
    backgroundColor: '#172923',
    borderWidth: 1,
    borderColor: '#365B49',
    alignItems: 'center',
  },
  fogIcon: { fontSize: 34 },
  fogTitle: { color: colors.text, fontSize: 19, fontWeight: '900', marginTop: 8 },
  fogText: { color: colors.muted, textAlign: 'center', fontSize: 12, lineHeight: 19, marginTop: 8 },
  distance: { color: colors.green, fontSize: 14, fontWeight: '900', marginTop: 14 },
  error: { color: '#FCA5A5', fontSize: 11, marginTop: 8 },
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 17,
    padding: 15,
    marginTop: 22,
  },
  metaValue: { fontSize: 15, fontWeight: '900', color: colors.text },
  metaLabel: { fontSize: 8, color: colors.muted, letterSpacing: 1, marginTop: 5 },
  primary: {
    backgroundColor: colors.green,
    padding: 16,
    borderRadius: 15,
    alignItems: 'center',
    marginTop: 20,
  },
  disabled: { opacity: 0.45 },
  done: { backgroundColor: '#245744' },
  primaryText: { color: '#092016', fontSize: 13, fontWeight: '900' },
  secondary: {
    borderColor: colors.line,
    borderWidth: 1,
    padding: 15,
    borderRadius: 15,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryText: { color: colors.text, fontWeight: '800' },
  note: { fontSize: 10, lineHeight: 16, color: colors.muted, marginTop: 20, marginBottom: 30 },
});
