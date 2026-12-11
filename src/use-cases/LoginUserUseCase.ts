import { User } from '../domain/entities/User';
import { InvalidCredentialsError } from '../domain/errors/AuthErrors';
import { IPasswordHasher } from '../domain/repositories/IPasswordHasher';
import { IUserRepository } from '../domain/repositories/IUserRepository';
import { normalizeLogin } from '../domain/utils/authValidation';

export class LoginUserUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly hasher: IPasswordHasher,
  ) {}

  async execute(rawLogin: string, password: string): Promise<User> {
    const found = await this.users.findByLogin(normalizeLogin(rawLogin));
    // Same error for an unknown login and a wrong password.
    if (!found || !(await this.hasher.verify(password, found.passwordHash))) {
      throw new InvalidCredentialsError();
    }
    return found.user;
  }
}
