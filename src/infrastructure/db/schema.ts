// SQLite database schema for EventScout / CityQuest.

// Each migration increments `PRAGMA user_version` by 1.
// Do NOT modify released migrations — append new entries for schema changes.

export interface Migration {
  version: number;
  description: string;
  sql: string;
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    description: 'Schemat początkowy: użytkownicy, POI, odkrycia, transport',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id            TEXT PRIMARY KEY NOT NULL,
        login         TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at    TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS pois (
        id          TEXT PRIMARY KEY NOT NULL,
        name        TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category    TEXT NOT NULL
                    CHECK (category IN ('MONUMENT', 'HISTORICAL', 'VIEWPOINT', 'NATURE', 'TOURISM')),
        lat         REAL NOT NULL,
        lng         REAL NOT NULL,
        xp_reward   INTEGER NOT NULL CHECK (xp_reward >= 0),
        created_at  TEXT NOT NULL
      );
      -- Indeks pod zapytania Bounding Box (lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?)
      CREATE INDEX IF NOT EXISTS idx_pois_lat_lng ON pois (lat, lng);

      CREATE TABLE IF NOT EXISTS discoveries (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id       TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        poi_id        TEXT NOT NULL REFERENCES pois (id) ON DELETE CASCADE,
        xp_gained     INTEGER NOT NULL CHECK (xp_gained >= 0),
        discovered_at TEXT NOT NULL,
        UNIQUE (user_id, poi_id)
      );
      CREATE INDEX IF NOT EXISTS idx_discoveries_user ON discoveries (user_id);
      CREATE INDEX IF NOT EXISTS idx_discoveries_poi ON discoveries (poi_id);

      CREATE TABLE IF NOT EXISTS stops (
        stop_id INTEGER PRIMARY KEY NOT NULL,
        name    TEXT NOT NULL,
        lat     REAL NOT NULL,
        lng     REAL NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_stops_lat_lng ON stops (lat, lng);

      CREATE TABLE IF NOT EXISTS departures_cache (
        stop_id    INTEGER PRIMARY KEY NOT NULL REFERENCES stops (stop_id) ON DELETE CASCADE,
        payload    TEXT NOT NULL,
        fetched_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS disruptions (
        id         TEXT PRIMARY KEY NOT NULL,
        title      TEXT NOT NULL,
        body       TEXT NOT NULL DEFAULT '',
        valid_from TEXT,
        valid_to   TEXT,
        fetched_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    description: 'Metadane aplikacji (np. data ostatniego importu przystanków)',
    sql: `
      CREATE TABLE IF NOT EXISTS app_meta (
        key   TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `,
  },
  {
    version: 3,
    description: 'Zapisane miejsca per użytkownik (relacja 1:N users → saved_pois)',
    sql: `
      CREATE TABLE IF NOT EXISTS saved_pois (
        user_id  TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        poi_id   TEXT NOT NULL REFERENCES pois (id) ON DELETE CASCADE,
        saved_at TEXT NOT NULL,
        PRIMARY KEY (user_id, poi_id)
      );
      -- Lists for one user use the primary key prefix (user_id); this index serves
      -- the reverse lookup and the ON DELETE CASCADE from pois.
      CREATE INDEX IF NOT EXISTS idx_saved_pois_poi ON saved_pois (poi_id);
      -- Earlier UI kept a global list as JSON in app_meta; it had no owner, so it is dropped.
      DELETE FROM app_meta WHERE key = 'saved_poi_ids';
    `,
  },
];

export const LATEST_SCHEMA_VERSION: number = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;
