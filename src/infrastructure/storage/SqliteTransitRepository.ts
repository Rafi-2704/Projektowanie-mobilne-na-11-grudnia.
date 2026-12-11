import { BoundingBox } from '../../domain/entities/BoundingBox';
import { CachedResult, Departure, Disruption, Stop } from '../../domain/entities/Transit';
import { ITransitRepository } from '../../domain/repositories/ITransitRepository';
import { ZtmApiClient, parseDepartures } from '../api/ZtmApiClient';
import { getDb } from '../db/Database';

// Stops change infrequently — refresh them at most once a week.
export const STOPS_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const META_STOPS_IMPORTED_AT = 'stops_imported_at';
const META_DISRUPTIONS_FETCHED_AT = 'disruptions_fetched_at';
const META_LAST_STOP_ID = 'last_stop_id';

interface StopRow {
  stop_id: number;
  name: string;
  lat: number;
  lng: number;
}

interface DisruptionRow {
  id: string;
  title: string;
  body: string;
  valid_from: string | null;
  valid_to: string | null;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** No fresh data and nothing cached. The message keeps the original cause (e.g. TLS/HTTP error). */
export class OfflineNoDataError extends Error {
  constructor(what: string, cause?: unknown) {
    super(
      `Brak aktualnych i zapisanych danych: ${what}.` +
        (cause === undefined ? '' : ` Przyczyna: ${describeError(cause)}`),
    );
    this.name = 'OfflineNoDataError';
  }
}

/**
 * Offline-First (cache-aside):
 * 1. Attempt to fetch fresh data from the API.
 * 2. Write successful responses to SQLite.
 * 3. Fall back to the latest cached entry with isStale = true when offline.
 */
export class SqliteTransitRepository implements ITransitRepository {
  constructor(
    private readonly api: ZtmApiClient = new ZtmApiClient(),
    private readonly now: () => Date = () => new Date(),
  ) {}

  // ---------- Stops ----------

  async findStopsInBoundingBox(box: BoundingBox): Promise<Stop[]> {
    await this.refreshStopsIfOutdated();

    const db = await getDb();
    const rows = await db.getAllAsync<StopRow>(
      `SELECT stop_id, name, lat, lng FROM stops
       WHERE lat BETWEEN ? AND ?
         AND lng BETWEEN ? AND ?`,
      [box.minLat, box.maxLat, box.minLng, box.maxLng],
    );
    return rows.map((row) => ({
      stopId: row.stop_id,
      name: row.name,
      coordinates: { latitude: row.lat, longitude: row.lng },
    }));
  }

  private async refreshStopsIfOutdated(): Promise<void> {
    const importedAt = await this.getMeta(META_STOPS_IMPORTED_AT);
    const age = importedAt
      ? this.now().getTime() - new Date(importedAt).getTime()
      : Number.POSITIVE_INFINITY;
    if (age < STOPS_MAX_AGE_MS) {
      return;
    }

    let stops: Stop[];
    try {
      stops = await this.api.fetchStops();
    } catch {
      // Offline fallback: use existing DB data (may be empty).
      return;
    }
    await this.saveStops(stops);
  }

  // 2,500+ stops: one transaction and one prepared statement.
  private async saveStops(stops: Stop[]): Promise<void> {
    const db = await getDb();
    const importedAt = this.now().toISOString();

    await db.withExclusiveTransactionAsync(async (txn) => {
      const statement = await txn.prepareAsync(
        `INSERT INTO stops (stop_id, name, lat, lng)
         VALUES (?, ?, ?, ?)
         ON CONFLICT (stop_id) DO UPDATE SET
           name = excluded.name,
           lat  = excluded.lat,
           lng  = excluded.lng`,
      );
      try {
        for (const stop of stops) {
          await statement.executeAsync([
            stop.stopId,
            stop.name,
            stop.coordinates.latitude,
            stop.coordinates.longitude,
          ]);
        }
      } finally {
        await statement.finalizeAsync();
      }
      await txn.runAsync(
        `INSERT INTO app_meta (key, value) VALUES (?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
        [META_STOPS_IMPORTED_AT, importedAt],
      );
    });
  }

  // ---------- Departures ----------

  async getDepartures(stopId: number): Promise<CachedResult<Departure[]>> {
    const db = await getDb();

    try {
      const departures = await this.api.fetchDepartures(stopId);
      const fetchedAt = this.now().toISOString();
      try {
        await db.runAsync(
          `INSERT INTO departures_cache (stop_id, payload, fetched_at)
           VALUES (?, ?, ?)
           ON CONFLICT (stop_id) DO UPDATE SET
             payload    = excluded.payload,
             fetched_at = excluded.fetched_at`,
          [stopId, JSON.stringify({ departures }), fetchedAt],
        );
      } catch {
        // A failed cache write must not block displaying fresh data.
      }
      return { data: departures, fetchedAt, isStale: false };
    } catch (error: unknown) {
      const row = await db.getFirstAsync<{ payload: string; fetched_at: string }>(
        'SELECT payload, fetched_at FROM departures_cache WHERE stop_id = ?',
        [stopId],
      );
      if (!row) {
        throw new OfflineNoDataError('odjazdy z tego przystanku', error);
      }
      const cached: unknown = JSON.parse(row.payload);
      return {
        data: parseDepartures(cached),
        fetchedAt: row.fetched_at,
        isStale: true,
      };
    }
  }

  // ---------- TRISTAR disruptions ----------

  async getDisruptions(): Promise<CachedResult<Disruption[]>> {
    const db = await getDb();

    try {
      const disruptions = await this.api.fetchDisruptions();
      const fetchedAt = this.now().toISOString();

      // The disruptions list represents the current state — replace it entirely.
      await db.withExclusiveTransactionAsync(async (txn) => {
        await txn.runAsync('DELETE FROM disruptions');
        for (const item of disruptions) {
          await txn.runAsync(
            `INSERT OR IGNORE INTO disruptions
               (id, title, body, valid_from, valid_to, fetched_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [item.id, item.title, item.body, item.validFrom, item.validTo, fetchedAt],
          );
        }
        await txn.runAsync(
          `INSERT INTO app_meta (key, value) VALUES (?, ?)
           ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
          [META_DISRUPTIONS_FETCHED_AT, fetchedAt],
        );
      });

      return { data: disruptions, fetchedAt, isStale: false };
    } catch (error: unknown) {
      // Empty table can mean "no disruptions" — we distinguish this by the last fetch timestamp.
      const fetchedAt = await this.getMeta(META_DISRUPTIONS_FETCHED_AT);
      if (!fetchedAt) {
        throw new OfflineNoDataError('komunikaty o utrudnieniach', error);
      }
      const rows = await db.getAllAsync<DisruptionRow>(
        'SELECT id, title, body, valid_from, valid_to FROM disruptions ORDER BY valid_from DESC',
      );
      return {
        data: rows.map((row) => ({
          id: row.id,
          title: row.title,
          body: row.body,
          validFrom: row.valid_from,
          validTo: row.valid_to,
        })),
        fetchedAt,
        isStale: true,
      };
    }
  }

  // ---------- Last used stop ----------
  // Indoors and offline the phone often cannot get a GPS fix at all. Remembering the
  // last stop lets the app still show its cached departures in that situation.

  async rememberLastStop(stopId: number): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO app_meta (key, value) VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      [META_LAST_STOP_ID, String(stopId)],
    );
  }

  async getLastStop(): Promise<Stop | null> {
    const value = await this.getMeta(META_LAST_STOP_ID);
    if (value === null) {
      return null;
    }
    const db = await getDb();
    const row = await db.getFirstAsync<StopRow>(
      'SELECT stop_id, name, lat, lng FROM stops WHERE stop_id = ?',
      [Number(value)],
    );
    return row
      ? {
          stopId: row.stop_id,
          name: row.name,
          coordinates: { latitude: row.lat, longitude: row.lng },
        }
      : null;
  }

  // ---------- Metadata ----------

  private async getMeta(key: string): Promise<string | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM app_meta WHERE key = ?',
      [key],
    );
    return row?.value ?? null;
  }
}
