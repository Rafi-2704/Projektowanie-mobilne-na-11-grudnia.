import seedFile from '../../../assets/data/pois-seed.json';
import { POI, POICategory } from '../../domain/entities/POI';
import { IPoiRepository } from '../../domain/repositories/IPoiRepository';
import { getDb } from '../db/Database';

const META_POI_SEED_VERSION = 'poi_seed_version';

const POI_CATEGORIES: readonly POICategory[] = [
  'MONUMENT',
  'HISTORICAL',
  'VIEWPOINT',
  'NATURE',
  'TOURISM',
];

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPOICategory(value: unknown): value is POICategory {
  return typeof value === 'string' && (POI_CATEGORIES as readonly string[]).includes(value);
}

function toPoi(raw: unknown): POI {
  if (
    !isObject(raw) ||
    typeof raw.id !== 'string' ||
    typeof raw.name !== 'string' ||
    typeof raw.description !== 'string' ||
    !isPOICategory(raw.category) ||
    !isObject(raw.coordinates) ||
    typeof raw.coordinates.latitude !== 'number' ||
    typeof raw.coordinates.longitude !== 'number' ||
    typeof raw.xpReward !== 'number' ||
    typeof raw.createdAt !== 'string'
  ) {
    throw new Error('Nieprawidłowy wpis w pois-seed.json');
  }
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description,
    category: raw.category,
    coordinates: {
      latitude: raw.coordinates.latitude,
      longitude: raw.coordinates.longitude,
    },
    xpReward: raw.xpReward,
    createdAt: raw.createdAt,
  };
}

/** The seed file is validated just like any other external data—without type casting. */
export function parsePoiSeed(json: unknown): { version: string; pois: POI[] } {
  if (!isObject(json) || typeof json.version !== 'string' || !Array.isArray(json.pois)) {
    throw new Error('Nieprawidłowy format pois-seed.json');
  }
  return { version: json.version, pois: json.pois.map(toPoi) };
}

/**
 * Loads bundled POIs (works offline from first launch).
 * Imports only when the seed version stored in app_meta has changed.
 * saveMany uses upsert, so re-importing does not wipe player discoveries.
 *
 * Call once on app startup before the first POI read.
 * Returns the number of imported POIs (0 = database was already up to date).
 */
export async function seedPoisIfNeeded(repository: IPoiRepository): Promise<number> {
  const raw: unknown = seedFile;
  const seed = parsePoiSeed(raw);

  const db = await getDb();
  const current = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    [META_POI_SEED_VERSION]
  );
  if (current?.value === seed.version) {
    return 0;
  }

  await repository.saveMany(seed.pois);
  await db.runAsync(
    `INSERT INTO app_meta (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    [META_POI_SEED_VERSION, seed.version]
  );
  return seed.pois.length;
}
