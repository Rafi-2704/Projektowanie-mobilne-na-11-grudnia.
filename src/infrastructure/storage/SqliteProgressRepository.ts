import { Discovery } from '../../domain/entities/Discovery';
import { UserProgress } from '../../domain/entities/UserProgress';
import { IProgressRepository } from '../../domain/repositories/IProgressRepository';
import { calculateLevel } from '../../domain/utils/levelCalculator';
import { getDb } from '../db/Database';

export class SqliteProgressRepository implements IProgressRepository {
  async getProgress(userId: string): Promise<UserProgress> {
    const db = await getDb();

    // Total XP is aggregated in the database to avoid storing a redundant `total_xp` column.
    const totals = await db.getFirstAsync<{ total_xp: number }>(
      `SELECT COALESCE(SUM(xp_gained), 0) AS total_xp
       FROM discoveries
       WHERE user_id = ?`,
      [userId]
    );

    const rows = await db.getAllAsync<{ poi_id: string }>(
      `SELECT poi_id FROM discoveries
       WHERE user_id = ?
       ORDER BY discovered_at`,
      [userId]
    );

    const totalXP = totals?.total_xp ?? 0;

    return {
      id: userId,
      totalXP,
      discoveredPOIs: rows.map((row) => row.poi_id),
      level: calculateLevel(totalXP),
    };
  }

  async hasDiscovered(userId: string, poiId: string): Promise<boolean> {
    const db = await getDb();
    // Uses the index automatically created by UNIQUE (user_id, poi_id).
    const row = await db.getFirstAsync<{ found: number }>(
      `SELECT 1 AS found FROM discoveries
       WHERE user_id = ? AND poi_id = ?
       LIMIT 1`,
      [userId, poiId]
    );
    return row !== null;
  }

  // Rediscovering the same POI violates the database UNIQUE constraint.
  // The error is rethrown so the store can roll back Optimistic UI state.
  async addDiscovery(discovery: Discovery): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO discoveries (user_id, poi_id, xp_gained, discovered_at)
       VALUES (?, ?, ?, ?)`,
      [
        discovery.userId,
        discovery.poiId,
        discovery.xpGained,
        discovery.discoveredAt,
      ]
    );
  }
}
