import { BoundingBox } from '../../domain/entities/BoundingBox';
import { POI, POICategory } from '../../domain/entities/POI';
import { IPoiRepository } from '../../domain/repositories/IPoiRepository';
import { getDb } from '../db/Database';

interface PoiRow {
  id: string;
  name: string;
  description: string;
  category: string;
  lat: number;
  lng: number;
  xp_reward: number;
  created_at: string;
}

const POI_CATEGORIES: readonly POICategory[] = [
  'MONUMENT',
  'HISTORICAL',
  'VIEWPOINT',
  'NATURE',
  'TOURISM',
];

function isPOICategory(value: string): value is POICategory {
  return (POI_CATEGORIES as readonly string[]).includes(value);
}

function mapRowToPoi(row: PoiRow): POI {
  if (!isPOICategory(row.category)) {
    throw new Error(`Nieznana kategoria POI w bazie: ${row.category}`);
  }
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    coordinates: { latitude: row.lat, longitude: row.lng },
    xpReward: row.xp_reward,
    createdAt: row.created_at,
  };
}

const SELECT_COLUMNS =
  'id, name, description, category, lat, lng, xp_reward, created_at';

// Uses upsert instead of INSERT OR REPLACE: REPLACE deletes and reinserts
// the row, which would wipe player discoveries via ON DELETE CASCADE.
const UPSERT_SQL = `
  INSERT INTO pois (id, name, description, category, lat, lng, xp_reward, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (id) DO UPDATE SET
    name        = excluded.name,
    description = excluded.description,
    category    = excluded.category,
    lat         = excluded.lat,
    lng         = excluded.lng,
    xp_reward   = excluded.xp_reward
`;

function toParams(poi: POI): (string | number)[] {
  return [
    poi.id,
    poi.name,
    poi.description,
    poi.category,
    poi.coordinates.latitude,
    poi.coordinates.longitude,
    poi.xpReward,
    poi.createdAt,
  ];
}

export class SQLitePoiRepository implements IPoiRepository {
  async getAll(): Promise<POI[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<PoiRow>(
      `SELECT ${SELECT_COLUMNS} FROM pois ORDER BY name`
    );
    return rows.map(mapRowToPoi);
  }

  async getById(id: string): Promise<POI | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<PoiRow>(
      `SELECT ${SELECT_COLUMNS} FROM pois WHERE id = ?`,
      [id]
    );
    return row ? mapRowToPoi(row) : null;
  }

  async save(poi: POI): Promise<void> {
    const db = await getDb();
    await db.runAsync(UPSERT_SQL, toParams(poi));
  }

  // Import wielu POI: jedna transakcja + jedno przygotowane zapytanie.
  async saveMany(pois: POI[]): Promise<void> {
    if (pois.length === 0) {
      return;
    }
    const db = await getDb();
    await db.withExclusiveTransactionAsync(async (txn) => {
      const statement = await txn.prepareAsync(UPSERT_SQL);
      try {
        for (const poi of pois) {
          await statement.executeAsync(toParams(poi));
        }
      } finally {
        await statement.finalizeAsync();
      }
    });
  }

  // Range query using the idx_pois_lat_lng index.
  async findInBoundingBox(box: BoundingBox): Promise<POI[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<PoiRow>(
      `SELECT ${SELECT_COLUMNS} FROM pois
       WHERE lat BETWEEN ? AND ?
         AND lng BETWEEN ? AND ?`,
      [box.minLat, box.maxLat, box.minLng, box.maxLng]
    );
    return rows.map(mapRowToPoi);
  }
}
