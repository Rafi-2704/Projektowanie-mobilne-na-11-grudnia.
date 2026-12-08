import { User } from '../../domain/entities/User';
import { IUserRepository } from '../../domain/repositories/IUserRepository';
import { getDb } from '../db/Database';

interface UserRow {
  id: string;
  login: string;
  password_hash: string;
  created_at: string;
}

export class LoginTakenError extends Error {
  constructor(login: string) {
    super(`Login "${login}" jest już zajęty.`);
    this.name = 'LoginTakenError';
  }
}

function isUniqueLoginViolation(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.includes('UNIQUE constraint failed: users.login')
  );
}

export class SqliteUserRepository implements IUserRepository {
  async create(user: User, passwordHash: string): Promise<void> {
    const db = await getDb();
    try {
      // Use `?` placeholders only — values are never concatenated into SQL (prevents SQL injection).
      await db.runAsync(
        `INSERT INTO users (id, login, password_hash, created_at)
         VALUES (?, ?, ?, ?)`,
        [user.id, user.login, passwordHash, user.createdAt]
      );
    } catch (error: unknown) {
      // Login uniqueness is enforced by the DB (UNIQUE constraint), preventing
      // concurrent registrations from succeeding even if both pass pre-checks.
      if (isUniqueLoginViolation(error)) {
        throw new LoginTakenError(user.login);
      }
      throw error;
    }
  }

  async findByLogin(
    login: string
  ): Promise<{ user: User; passwordHash: string } | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<UserRow>(
      `SELECT id, login, password_hash, created_at
       FROM users
       WHERE login = ?`,
      [login]
    );

    if (!row) {
      return null;
    }

    return {
      user: { id: row.id, login: row.login, createdAt: row.created_at },
      passwordHash: row.password_hash,
    };
  }
}
