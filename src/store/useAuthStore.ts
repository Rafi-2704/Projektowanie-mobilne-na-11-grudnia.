import * as Crypto from 'expo-crypto';
import { create } from 'zustand';

import { User } from '../domain/entities/User';
import { ISessionRepository } from '../domain/repositories/ISessionRepository';
import { BcryptPasswordHasher } from '../infrastructure/security/BcryptPasswordHasher';
import { SqliteSessionRepository } from '../infrastructure/storage/SqliteSessionRepository';
import { SqliteUserRepository } from '../infrastructure/storage/SqliteUserRepository';
import { LoginUserUseCase } from '../use-cases/LoginUserUseCase';
import { RegisterUserUseCase } from '../use-cases/RegisterUserUseCase';

const users = new SqliteUserRepository();
const hasher = new BcryptPasswordHasher();
const session: ISessionRepository = new SqliteSessionRepository();
const registerUser = new RegisterUserUseCase(users, hasher, () => Crypto.randomUUID());
const loginUser = new LoginUserUseCase(users, hasher);

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthState {
  status: AuthStatus;
  user: User | null;
  /** Restores the session saved in SQLite (call once on app start). */
  restore: () => Promise<void>;
  login: (login: string, password: string) => Promise<void>;
  register: (login: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  user: null,

  restore: async () => {
    try {
      const user = await session.getCurrentUser();
      set(user ? { status: 'signedIn', user } : { status: 'signedOut', user: null });
    } catch (error: unknown) {
      console.warn('Nie udało się odczytać sesji.', error);
      set({ status: 'signedOut', user: null });
    }
  },

  // Errors (validation, taken login, wrong credentials) are re-thrown for the form to show.
  login: async (login, password) => {
    const user = await loginUser.execute(login, password);
    await session.setCurrentUser(user);
    set({ status: 'signedIn', user });
  },

  register: async (login, password) => {
    const user = await registerUser.execute(login, password);
    await session.setCurrentUser(user);
    set({ status: 'signedIn', user });
  },

  logout: async () => {
    await session.clear();
    set({ status: 'signedOut', user: null });
  },
}));
