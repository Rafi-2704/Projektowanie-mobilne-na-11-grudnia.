import * as SQLite from 'expo-sqlite';

import { MIGRATIONS } from './schema';

const DATABASE_NAME = 'eventscout.db';

 //Shared singleton database connection across all repositories.
 //Lazily initialized on first `getDb()` call without top-level await;
 //concurrent callers await the same initialization promise.

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = initialize().catch((error: unknown) => {
      // Allows retrying on the next call if initialization fails.
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

async function initialize(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);

  // PRAGMAs must run outside transactions or SQLite ignores them.
  // Enables WAL mode for non-blocking concurrent reads and faster writes.
  await db.execAsync('PRAGMA journal_mode = WAL;');
  // Foreign keys are disabled by default in SQLite and must be enabled per connection.
  await db.execAsync('PRAGMA foreign_keys = ON;');

  await dropLegacyPoisTable(db);
  await runMigrations(db);

  return db;
}

 // Legacy versions stored POIs as JSON in a `payload` column, preventing spatial indexing.
 // Drops this dev-only table before running migrations.
 
async function dropLegacyPoisTable(db: SQLite.SQLiteDatabase): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(pois);'
  );
  const isLegacy = columns.some((column) => column.name === 'payload');

  if (isLegacy) {
    await db.execAsync('DROP TABLE pois;');
  }
}

async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version;'
  );
  const currentVersion = row?.user_version ?? 0;

  const pending = MIGRATIONS.filter(
    (migration) => migration.version > currentVersion
  );

  for (const migration of pending) {
    // Runs each migration in a separate transaction: all or nothing.
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(migration.sql);
      // PRAGMA ignores `?` placeholders; interpolating a trusted internal number directly.
      await txn.execAsync(`PRAGMA user_version = ${migration.version};`);
    });
  }
}
