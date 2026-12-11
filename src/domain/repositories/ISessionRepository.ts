import { User } from '../entities/User';

/** The signed-in user, kept between app launches. */
export interface ISessionRepository {
  getCurrentUser(): Promise<User | null>;
  setCurrentUser(user: User): Promise<void>;
  clear(): Promise<void>;
}
