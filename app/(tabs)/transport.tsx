import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Coordinates } from '../../src/domain/entities/POI';
import type { CachedResult, Departure, Disruption, Stop } from '../../src/domain/entities/Transit';
import { createBoundingBox } from '../../src/domain/utils/boundingBox';
import { calculateDistanceInMeters } from '../../src/domain/utils/distanceCalculator';
import { colors, Header, Screen } from '../../src/components/ui/EventScoutUI';
import { ExpoLocationService } from '../../src/infrastructure/location/ExpoLocationService';
import {
  OfflineNoDataError,
  SqliteTransitRepository,
} from '../../src/infrastructure/storage/SqliteTransitRepository';
import { LocationPermissionError } from '../../src/domain/errors/LocationPermissionError';

const NEARBY_STOPS_RADIUS_METERS = 1000;
const GPS_TIMEOUT_MS = 8000;

const transit = new SqliteTransitRepository();
const gps = new ExpoLocationService();

/** distance = null: last used stop shown because there is no GPS fix. */
type NearestStop = Stop & { distance: number | null };

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Nieznany błąd.';
}

/**
 * Message for the user. Technical details (e.g. Java exceptions from fetch) go to the
 * log only — on screen they would look like a crash, while the app works correctly.
 */
function friendlyMessage(scope: string, error: unknown): string {
  console.warn(`[Transport] ${scope}:`, errorMessage(error));
  if (error instanceof OfflineNoDataError) {
    return 'Brak połączenia z internetem. Dane pojawią się po pierwszym połączeniu.';
  }
  if (error instanceof LocationPermissionError) {
    return 'Brak zgody na lokalizację – nie można wskazać najbliższego przystanku.';
  }
  return 'Nie udało się pobrać danych. Spróbuj ponownie później.';
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
}

function StaleInfo({ result }: { result: CachedResult<unknown> | null }) {
  if (!result?.isStale) {
    return null;
  }
  return <Text style={s.stale}>Offline · dane zapisane o {formatTime(result.fetchedAt)}</Text>;
}

export default function TransportScreen() {
  const [stop, setStop] = useState<NearestStop | null>(null);
  const [departures, setDepartures] = useState<CachedResult<Departure[]> | null>(null);
  const [disruptions, setDisruptions] = useState<CachedResult<Disruption[]> | null>(null);
  const [loading, setLoading] = useState(true);
  const [departuresNotice, setDeparturesNotice] = useState<string | null>(null);
  const [disruptionsNotice, setDisruptionsNotice] = useState<string | null>(null);
  const lastPosition = useRef<Coordinates | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);

    const disruptionsTask = transit
      .getDisruptions()
      .then((result) => {
        setDisruptions(result);
        setDisruptionsNotice(null);
      })
      .catch((error: unknown) => {
        setDisruptions(null);
        setDisruptionsNotice(friendlyMessage('Utrudnienia', error));
      });

    const departuresTask = (async () => {
      // 1. Position: fresh fix, else the latest one from the running GPS watch.
      let position: Coordinates | null = null;
      let locationError: unknown = null;
      let notice: string | null = null;
      try {
        position = await withTimeout(
          gps.getCurrentPosition(),
          GPS_TIMEOUT_MS,
          'Nie udało się ustalić pozycji GPS.',
        );
      } catch (error: unknown) {
        position = lastPosition.current;
        locationError = error;
      }

      // 2. Stop: nearest one, or the last used stop when there is no position at all.
      let target: NearestStop | null = null;
      try {
        if (position) {
          const here = position;
          const stops = await transit.findStopsInBoundingBox(
            createBoundingBox(here, NEARBY_STOPS_RADIUS_METERS),
          );
          target =
            stops
              .map((item) => ({
                ...item,
                distance: calculateDistanceInMeters(
                  here.latitude,
                  here.longitude,
                  item.coordinates.latitude,
                  item.coordinates.longitude,
                ),
              }))
              .sort((a, b) => a.distance - b.distance)[0] ?? null;
          if (target) await transit.rememberLastStop(target.stopId);
        } else {
          const last = await transit.getLastStop();
          target = last ? { ...last, distance: null } : null;
          if (!target && locationError) notice = friendlyMessage('Lokalizacja', locationError);
        }
      } catch (error: unknown) {
        notice = friendlyMessage('Przystanki', error);
      }

      // 3. Departures: stop and its departures are always updated together.
      let result: CachedResult<Departure[]> | null = null;
      if (target) {
        try {
          result = await transit.getDepartures(target.stopId);
        } catch (error: unknown) {
          notice = friendlyMessage('Odjazdy', error);
        }
      }
      setStop(target);
      setDepartures(result);
      setDeparturesNotice(notice);
    })();

    await Promise.all([disruptionsTask, departuresTask]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Keep the latest GPS fix; used when a one-off position request fails or times out.
  useEffect(() => {
    let stop: (() => void) | undefined;
    let active = true;
    gps
      .watchPosition((next) => {
        lastPosition.current = next;
      })
      .then((unsubscribe) => {
        if (active) stop = unsubscribe;
        else unsubscribe();
      })
      .catch(() => undefined);
    return () => {
      active = false;
      stop?.();
    };
  }, []);

  return (
    <Screen>
      <Header
        eyebrow="Gdańsk · transport miejski"
        title="Komunikacja"
        right={
          <Pressable onPress={() => void refresh()} disabled={loading}>
            <Text style={s.refresh}>↻ Odśwież</Text>
          </Pressable>
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 30 }}
      >
        <Text style={s.section}>NAJBLIŻSZY PRZYSTANEK</Text>
        <View style={s.panel}>
          {stop ? (
            <>
              <Text style={s.stop}>{stop.name}</Text>
              <Text style={s.muted}>
                {stop.distance === null
                  ? 'Ostatnio używany przystanek (brak pozycji GPS)'
                  : `${Math.round(stop.distance)} m od Ciebie`}
              </Text>
              <StaleInfo result={departures} />
              {departures && departures.data.length > 0 ? (
                departures.data.slice(0, 8).map((d, i) => (
                  <View key={`${d.line}-${d.estimatedTime}-${i}`} style={s.departure}>
                    <Text style={s.line}>{d.line}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.destination}>{d.headsign}</Text>
                      <Text style={s.muted}>{formatTime(d.estimatedTime)}</Text>
                    </View>
                    <Text style={s.delay}>
                      {d.delayInSeconds == null
                        ? '—'
                        : d.delayInSeconds > 60
                          ? `+${Math.round(d.delayInSeconds / 60)} min`
                          : 'Na czas'}
                    </Text>
                  </View>
                ))
              ) : departuresNotice ? (
                <Text style={s.notice2}>{departuresNotice}</Text>
              ) : (
                <Text style={s.muted}>Brak odjazdów do wyświetlenia.</Text>
              )}
            </>
          ) : (
            <Text style={departuresNotice ? s.notice2 : s.muted}>
              {loading
                ? 'Szukam najbliższego przystanku…'
                : (departuresNotice ??
                  `Brak przystanków w promieniu ${NEARBY_STOPS_RADIUS_METERS} m.`)}
            </Text>
          )}
        </View>

        <Text style={s.section}>KOMUNIKATY ZTM (TRISTAR)</Text>
        <View style={s.panel}>
          <StaleInfo result={disruptions} />
          {disruptions && disruptions.data.length > 0 ? (
            disruptions.data.map((d) => (
              <View key={d.id} style={s.notice}>
                <Text style={s.noticeTitle}>{d.title}</Text>
                {d.body ? <Text style={s.muted}>{d.body}</Text> : null}
              </View>
            ))
          ) : (
            <Text style={disruptionsNotice ? s.notice2 : s.muted}>
              {disruptions
                ? 'Brak aktualnych komunikatów.'
                : (disruptionsNotice ?? 'Komunikaty niedostępne.')}
            </Text>
          )}
        </View>

        {loading ? <ActivityIndicator color={colors.green} style={{ margin: 18 }} /> : null}
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  refresh: { color: colors.green, fontWeight: '900' },
  section: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.6,
    color: colors.green,
    marginTop: 20,
    marginBottom: 10,
  },
  panel: {
    backgroundColor: colors.panel,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 18,
    padding: 15,
  },
  stop: { color: colors.text, fontSize: 17, fontWeight: '900' },
  muted: { color: colors.muted, fontSize: 11, lineHeight: 17, marginTop: 4 },
  stale: { color: colors.orange, fontSize: 11, fontWeight: '800', marginTop: 6 },
  departure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  line: {
    backgroundColor: '#244C3A',
    color: colors.green,
    fontWeight: '900',
    padding: 9,
    borderRadius: 9,
    minWidth: 42,
    textAlign: 'center',
  },
  destination: { color: colors.text, fontSize: 12, fontWeight: '800' },
  delay: { color: colors.green, fontSize: 11, fontWeight: '900' },
  notice: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  noticeTitle: { color: colors.text, fontSize: 13, fontWeight: '800' },
  // Calm, non-alarming notice (offline is an expected state, not a crash).
  notice2: { color: colors.orange, fontSize: 12, lineHeight: 18, marginTop: 8 },
});
