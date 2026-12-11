import { ISavedPoiRepository } from '../../domain/repositories/ISavedPoiRepository';
import { getDb } from '../db/Database';

export class SqliteSavedPoiRepository implements ISavedPoiRepository {
  constructor(private readonly now: () => Date = () => new Date()) {}

  async getSavedIds(userId: string): Promise<string[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{ poi_id: string }>(
      `SELECT poi_id FROM saved_pois
       WHERE user_id = ?
       ORDER BY saved_at DESC`,
      [userId],
    );
    return rows.map((row) => row.poi_id);
  }

  /** Idempotent: saving the same POI twice keeps one row (primary key user_id + poi_id). */
  async save(userId: string, poiId: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO saved_pois (user_id, poi_id, saved_at)
       VALUES (?, ?, ?)
       ON CONFLICT (user_id, poi_id) DO NOTHING`,
      [userId, poiId, this.now().toISOString()],
    );
  }

  async remove(userId: string, poiId: string): Promise<void> {
    const db = await getDb();
    await db.runAsync('DELETE FROM saved_pois WHERE user_id = ? AND poi_id = ?', [userId, poiId]);
  }
}
