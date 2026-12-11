import { User } from '../../domain/entities/User';
import { ISessionRepository } from '../../domain/repositories/ISessionRepository';
import { getDb } from '../db/Database';

const META_SESSION_USER_ID = 'session_user_id';

interface UserRow {
  id: string;
  login: string;
  created_at: string;
}

/**
 * Stores only the id of the signed-in user in app_meta; the user itself is read
 * from the users table, so a removed account cannot stay "signed in".
 * No password or hash is ever kept in the session.
 */
export class SqliteSessionRepository implements ISessionRepository {
  async getCurrentUser(): Promise<User | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<UserRow>(
      `SELECT u.id, u.login, u.created_at
       FROM app_meta m
       JOIN users u ON u.id = m.value
       WHERE m.key = ?`,
      [META_SESSION_USER_ID],
    );
    return row ? { id: row.id, login: row.login, createdAt: row.created_at } : null;
  }

  async setCurrentUser(user: User): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO app_meta (key, value) VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      [META_SESSION_USER_ID, user.id],
    );
  }

  async clear(): Promise<void> {
    const db = await getDb();
    await db.runAsync('DELETE FROM app_meta WHERE key = ?', [META_SESSION_USER_ID]);
  }
}
