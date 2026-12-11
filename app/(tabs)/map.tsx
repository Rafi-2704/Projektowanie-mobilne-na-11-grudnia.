import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen, Header, colors, Chip } from '../../src/components/ui/EventScoutUI';
import MapView from '../../src/components/MapView';
import { usePoiStore } from '../../src/store/usePoiStore';
import { router } from 'expo-router';
import type { POI, Coordinates } from '../../src/domain/entities/POI';
import { SQLitePoiRepository } from '../../src/infrastructure/storage/SQLitePoiRepository';
import { seedPoisIfNeeded } from '../../src/infrastructure/seed/PoiSeeder';
import { ExpoLocationService } from '../../src/infrastructure/location/ExpoLocationService';
import { calculateDistanceInMeters } from '../../src/domain/utils/distanceCalculator';
import {
  formatDistance,
  HIDDEN_POI_NAME,
  isPoiRevealed,
  REVEAL_RADIUS_METERS,
} from '../../src/domain/utils/fogOfWar';
const location = new ExpoLocationService();
export default function MapScreen() {
  const { pois, setPois, discoveredIds } = usePoiStore();
  const [selected, setSelected] = useState<POI | null>(null);
  const [userPosition, setUserPosition] = useState<Coordinates | null>(null);
  const [gpsError, setGpsError] = useState(false);
  useEffect(() => {
    if (!pois.length) {
      const repo = new SQLitePoiRepository();
      seedPoisIfNeeded(repo)
        .then(() => repo.getAll())
        .then(setPois)
        .catch(console.warn);
    }
  }, [pois.length, setPois]);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let active = true;
    location
      .watchPosition(
        (position) => {
          if (active) {
            setUserPosition(position);
            setGpsError(false);
          }
        },
        () => {
          if (active) setGpsError(true);
        },
      )
      .then((unsubscribe) => {
        if (active) stop = unsubscribe;
        else unsubscribe();
      })
      .catch(() => setGpsError(true));
    return () => {
      active = false;
      stop?.();
    };
  }, []);
  const distanceTo = useCallback(
    (poi: POI): number | null =>
      userPosition
        ? calculateDistanceInMeters(
            userPosition.latitude,
            userPosition.longitude,
            poi.coordinates.latitude,
            poi.coordinates.longitude,
          )
        : null,
    [userPosition],
  );
  const isRevealed = useCallback(
    (poi: POI) => isPoiRevealed(distanceTo(poi), discoveredIds.includes(poi.id)),
    [distanceTo, discoveredIds],
  );
  // Marker labels respect the fog of war: names appear only within 25 m or once discovered.
  const labelFor = useCallback(
    (poi: POI) => (isRevealed(poi) ? poi.name : HIDDEN_POI_NAME),
    [isRevealed],
  );
  const selectedInfo = useMemo(() => {
    if (!selected) return null;
    const distance = distanceTo(selected);
    return { revealed: isRevealed(selected), distance };
  }, [selected, distanceTo, isRevealed]);
  return (
    <Screen>
      <Header
        eyebrow="Eksploruj przestrzeń"
        title="Mapa"
        right={<Chip label={`${pois.length} POI`} />}
      />
      <View style={s.map}>
        <MapView
          pois={pois}
          onSelect={setSelected}
          userPosition={userPosition}
          labelFor={labelFor}
        />
      </View>
      <View style={s.tip}>
        <Text style={{ fontSize: 18 }}>⌖</Text>
        <Text style={s.tipText}>
          {gpsError
            ? 'Brak dostępu do GPS — zezwól aplikacji na lokalizację.'
            : userPosition
              ? 'Niebieski znacznik pokazuje Twoją pozycję. Dotknij punktu POI, aby poznać miejsce.'
              : 'Oczekiwanie na pozycję GPS…'}
        </Text>
      </View>
      <Modal
        visible={!!selected}
        transparent
        animationType="slide"
        onRequestClose={() => setSelected(null)}
      >
        <Pressable style={s.overlay} onPress={() => setSelected(null)}>
          <Pressable style={s.sheet} onPress={() => {}}>
            <View style={s.handle} />
            <Text style={s.eyebrow}>MIEJSCE DO ODKRYCIA</Text>
            <Text style={s.name}>
              {selected && selectedInfo?.revealed ? selected.name : HIDDEN_POI_NAME}
            </Text>
            <Text style={s.desc}>
              {selected && selectedInfo?.revealed
                ? selected.description
                : `Podejdź na ${REVEAL_RADIUS_METERS} m, aby odkryć szczegóły.` +
                  (selectedInfo?.distance != null
                    ? ` Jesteś ${formatDistance(selectedInfo.distance)} od celu.`
                    : '')}
            </Text>
            <Pressable
              style={s.button}
              onPress={() => {
                const id = selected?.id;
                setSelected(null);
                if (id) router.push({ pathname: '/place/[id]', params: { id } });
              }}
            >
              <Text style={s.buttonText}>Zobacz szczegóły</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}
const s = StyleSheet.create({
  map: { flex: 1, minHeight: 300, marginBottom: 15 },
  tip: {
    backgroundColor: colors.panel,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  tipText: { color: colors.muted, fontSize: 12, flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0009' },
  sheet: {
    backgroundColor: colors.panel,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 24,
    paddingBottom: 36,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 4,
    backgroundColor: colors.muted,
    alignSelf: 'center',
    marginBottom: 20,
  },
  eyebrow: { color: colors.green, fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  name: { color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 8 },
  desc: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 10 },
  button: {
    backgroundColor: colors.green,
    padding: 15,
    borderRadius: 15,
    alignItems: 'center',
    marginTop: 20,
  },
  buttonText: { color: '#092016', fontWeight: '900' },
});
