import * as SQLite from 'expo-sqlite';

import { POI } from '../../domain/entities/POI';
import { IPoiRepository } from '../../domain/repositories/IPoiRepository';

export class SQLitePoiRepository implements IPoiRepository {
  private dbPromise = SQLite.openDatabaseAsync('eventscout.db');

  private async initialize() {
    const db = await this.dbPromise;

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS pois (
        id TEXT PRIMARY KEY NOT NULL,
        payload TEXT NOT NULL
      );
    `);

    return db;
  }

  async getAll(): Promise<POI[]> {
    const db = await this.initialize();

    const rows = await db.getAllAsync<{ payload: string }>(
      'SELECT payload FROM pois'
    );

    return rows.map((row) => JSON.parse(row.payload) as POI);
  }

  async getById(id: string): Promise<POI | null> {
    const db = await this.initialize();

    const row = await db.getFirstAsync<{ payload: string }>(
      'SELECT payload FROM pois WHERE id = ?',
      id
    );

    return row ? JSON.parse(row.payload) as POI : null;
  }

  async save(poi: POI): Promise<void> {
    const db = await this.initialize();

    await db.runAsync(
      `INSERT OR REPLACE INTO pois (id, payload)
       VALUES (?, ?)`,
      poi.id,
      JSON.stringify(poi)
    );
  }
}