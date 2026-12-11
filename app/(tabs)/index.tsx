import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Screen, Header, Chip, POICard, colors } from '../../src/components/ui/EventScoutUI';
import { usePoiStore } from '../../src/store/usePoiStore';
import { SQLitePoiRepository } from '../../src/infrastructure/storage/SQLitePoiRepository';
import { seedPoisIfNeeded } from '../../src/infrastructure/seed/PoiSeeder';
import NearbyRadar from '../../src/components/NearbyRadar';
import { POICategory } from '../../src/domain/entities/POI';
import { useAuthStore } from '../../src/store/useAuthStore';
import { ExpoLocationService } from '../../src/infrastructure/location/ExpoLocationService';
import type { Coordinates } from '../../src/domain/entities/POI';
import { calculateDistanceInMeters } from '../../src/domain/utils/distanceCalculator';
import { formatDistance, HIDDEN_POI_NAME, isPoiRevealed } from '../../src/domain/utils/fogOfWar';
const repo = new SQLitePoiRepository();
const locationService = new ExpoLocationService();
const filters: { label: string; value: POICategory | 'ALL' }[] = [
  { label: 'Wszystko', value: 'ALL' },
  { label: 'Natura', value: 'NATURE' },
  { label: 'Zabytki', value: 'MONUMENT' },
  { label: 'Historia', value: 'HISTORICAL' },
  { label: 'Widoki', value: 'VIEWPOINT' },
];
export default function DiscoverScreen() {
  const { pois, savedIds, discoveredIds, loading, setPois, setLoading, loadUserData, toggleSaved } =
    usePoiStore();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [filter, setFilter] = useState<POICategory | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState<Coordinates | null>(null);
  // POIs (seed imported on first start) and the signed-in user's progress and bookmarks.
  useEffect(() => {
    if (!userId) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        await seedPoisIfNeeded(repo);
        const data = await repo.getAll();
        if (active) setPois(data);
        await loadUserData(userId);
      } catch (e) {
        console.warn('Nie udało się załadować POI', e);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [userId, setLoading, setPois, loadUserData]);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let active = true;
    locationService
      .watchPosition((p) => {
        if (active) setPosition(p);
      })
      .then((unsubscribe) => {
        if (active) stop = unsubscribe;
        else unsubscribe();
      })
      .catch((e) => console.warn('GPS niedostępny', e));
    return () => {
      active = false;
      stop?.();
    };
  }, []);
  // Distance to every POI (null without GPS) and fog-of-war state.
  const placed = useMemo(
    () =>
      pois.map((p) => {
        const distance = position
          ? calculateDistanceInMeters(
              position.latitude,
              position.longitude,
              p.coordinates.latitude,
              p.coordinates.longitude,
            )
          : null;
        return {
          poi: p,
          distance,
          revealed: isPoiRevealed(distance, discoveredIds.includes(p.id)),
        };
      }),
    [pois, position, discoveredIds],
  );
  const nearest = useMemo(
    () =>
      placed
        .filter((item) => item.distance !== null)
        .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))[0] ?? null,
    [placed],
  );
  const data = useMemo(() => {
    const phrase = query.trim().toLowerCase();
    return placed
      .filter(
        (item) =>
          (filter === 'ALL' || item.poi.category === filter) &&
          // Hidden POIs must not be found by name, or search would lift the fog of war.
          (phrase === '' ||
            (item.revealed &&
              `${item.poi.name} ${item.poi.description}`.toLowerCase().includes(phrase))),
      )
      .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
  }, [placed, filter, query]);
  const totalXp = useMemo(
    () => pois.filter((p) => discoveredIds.includes(p.id)).reduce((sum, p) => sum + p.xpReward, 0),
    [pois, discoveredIds],
  );
  return (
    <Screen>
      <Header
        eyebrow="Twoje miasto, nowe historie"
        title="Odkrywaj"
        right={
          <View style={s.xp}>
            <Text style={s.xpText}>✦ {totalXp} XP</Text>
          </View>
        }
      />
      <View style={s.hero}>
        <View style={{ flex: 1 }}>
          <Text style={s.heroTag}>TRYB ODKRYWCY</Text>
          <Text style={s.heroTitle}>Wyjdź poza{'\n'}utarte ścieżki.</Text>
          <Text style={s.heroSub}>Znajdź miejsca warte odkrycia blisko Ciebie.</Text>
          <Pressable onPress={() => router.push('/(tabs)/map')} style={s.cta}>
            <Text style={s.ctaText}>Otwórz mapę ↗</Text>
          </Pressable>
        </View>
        <NearbyRadar
          distance={nearest?.distance ?? null}
          targetName={nearest ? (nearest.revealed ? nearest.poi.name : HIDDEN_POI_NAME) : null}
        />
      </View>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Szukaj miejsc..."
        placeholderTextColor={colors.muted}
        style={s.search}
      />
      <View style={s.sectionHead}>
        <Text style={s.sectionTitle}>Miejsca do odkrycia</Text>
        <Text style={s.count}>{data.length} miejsc</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.filters}
        contentContainerStyle={{ gap: 8, paddingBottom: 13 }}
      >
        {filters.map((f) => (
          <Chip
            key={f.value}
            label={f.label}
            active={filter === f.value}
            onPress={() => setFilter(f.value)}
          />
        ))}
      </ScrollView>
      {loading ? (
        <ActivityIndicator color={colors.green} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.poi.id}
          renderItem={({ item }) => (
            <POICard
              poi={item.poi}
              saved={savedIds.includes(item.poi.id)}
              discovered={discoveredIds.includes(item.poi.id)}
              revealed={item.revealed}
              distanceLabel={item.distance === null ? null : formatDistance(item.distance)}
              onPress={() => router.push({ pathname: '/place/[id]', params: { id: item.poi.id } })}
              onSave={() => userId && toggleSaved(userId, item.poi.id)}
            />
          )}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 30 }}
          initialNumToRender={8}
          windowSize={7}
          removeClippedSubviews
        />
      )}
    </Screen>
  );
}
const s = StyleSheet.create({
  xp: { backgroundColor: '#18372D', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  xpText: { color: colors.green, fontWeight: '800', fontSize: 12 },
  hero: {
    backgroundColor: '#17382F',
    borderRadius: 24,
    padding: 19,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 25,
    overflow: 'hidden',
  },
  heroTag: { color: colors.green, fontSize: 9, fontWeight: '900', letterSpacing: 1.6 },
  heroTitle: { fontSize: 24, lineHeight: 28, fontWeight: '900', color: '#F4FFF8', marginTop: 8 },
  heroSub: { fontSize: 11, lineHeight: 16, color: '#B3D0C2', marginTop: 8, maxWidth: 190 },
  cta: {
    backgroundColor: colors.green,
    alignSelf: 'flex-start',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 20,
    marginTop: 13,
  },
  ctaText: { color: '#092016', fontSize: 11, fontWeight: '900' },
  search: {
    backgroundColor: colors.panel,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 13,
    marginBottom: 17,
  },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  count: { fontSize: 11, color: colors.muted },
  // A horizontal ScrollView grows/shrinks by default; without this the list squeezed
  // the filter row and the chip labels were clipped.
  filters: { flexGrow: 0, flexShrink: 0 },
});
