import { User } from '../domain/entities/User';
import { LoginTakenError } from '../domain/errors/AuthErrors';
import { IPasswordHasher } from '../domain/repositories/IPasswordHasher';
import { IUserRepository } from '../domain/repositories/IUserRepository';
import { normalizeLogin, validateLogin, validatePassword } from '../domain/utils/authValidation';

export class RegisterUserUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly hasher: IPasswordHasher,
    // Injected so the domain does not depend on expo-crypto and tests are deterministic.
    private readonly generateId: () => string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(rawLogin: string, password: string): Promise<User> {
    const login = normalizeLogin(rawLogin);
    validateLogin(login);
    validatePassword(password);

    // Fast, friendly check; the UNIQUE constraint in the database is the final guard.
    if (await this.users.findByLogin(login)) {
      throw new LoginTakenError(login);
    }

    const user: User = { id: this.generateId(), login, createdAt: this.now().toISOString() };
    await this.users.create(user, await this.hasher.hash(password));
    return user;
  }
}
