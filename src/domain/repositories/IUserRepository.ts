import { User } from '../entities/User';

export interface IUserRepository {
  create(user: User, passwordHash: string): Promise<void>;
  findByLogin(
    login: string
  ): Promise<{ user: User; passwordHash: string } | null>;
}
