import { User } from '../../domain/entities/User';
import {
  AuthValidationError,
  InvalidCredentialsError,
  LoginTakenError,
} from '../../domain/errors/AuthErrors';
import { IPasswordHasher } from '../../domain/repositories/IPasswordHasher';
import { IUserRepository } from '../../domain/repositories/IUserRepository';
import { LoginUserUseCase } from '../LoginUserUseCase';
import { RegisterUserUseCase } from '../RegisterUserUseCase';

class InMemoryUserRepository implements IUserRepository {
  readonly rows = new Map<string, { user: User; passwordHash: string }>();

  async create(user: User, passwordHash: string): Promise<void> {
    this.rows.set(user.login, { user, passwordHash });
  }

  async findByLogin(login: string): Promise<{ user: User; passwordHash: string } | null> {
    return this.rows.get(login) ?? null;
  }
}

// Reversible fake: lets tests check that only the hash is stored.
const fakeHasher: IPasswordHasher = {
  hash: jest.fn(async (plain: string) => `hashed:${plain}`),
  verify: jest.fn(async (plain: string, hash: string) => hash === `hashed:${plain}`),
};

const NOW = new Date('2026-12-11T08:00:00.000Z');

function setup() {
  const users = new InMemoryUserRepository();
  const register = new RegisterUserUseCase(
    users,
    fakeHasher,
    () => 'user-1',
    () => NOW,
  );
  const login = new LoginUserUseCase(users, fakeHasher);
  return { users, register, login };
}

describe('RegisterUserUseCase', () => {
  it('tworzy konto z znormalizowanym loginem i zapisuje tylko hash hasła', async () => {
    const { users, register } = setup();

    const user = await register.execute('  Ania.K ', 'tajne-haslo');

    expect(user).toEqual({ id: 'user-1', login: 'ania.k', createdAt: NOW.toISOString() });
    expect(users.rows.get('ania.k')?.passwordHash).toBe('hashed:tajne-haslo');
  });

  it('odrzuca zajęty login (także w innej wielkości liter)', async () => {
    const { register } = setup();
    await register.execute('ania', 'tajne-haslo');

    await expect(register.execute('ANIA', 'inne-haslo')).rejects.toBeInstanceOf(LoginTakenError);
  });

  it.each([
    ['za krótki login', 'ab', 'tajne-haslo'],
    ['niedozwolone znaki w loginie', 'ania kowalska', 'tajne-haslo'],
    ['hasło krótsze niż 8 znaków', 'ania', '1234567'],
    ['hasło dłuższe niż 72 bajty', 'ania', 'ą'.repeat(37)],
  ])('odrzuca: %s', async (_name, rawLogin, password) => {
    const { register } = setup();

    await expect(register.execute(rawLogin, password)).rejects.toBeInstanceOf(AuthValidationError);
  });

  it('bez podanego zegara zapisuje bieżący czas utworzenia konta', async () => {
    const users = new InMemoryUserRepository();
    const before = Date.now();

    const user = await new RegisterUserUseCase(users, fakeHasher, () => 'user-2').execute(
      'ola',
      'tajne-haslo',
    );

    expect(Date.parse(user.createdAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(user.createdAt)).toBeLessThanOrEqual(Date.now());
  });

  it('przyjmuje hasło dokładnie 8-znakowe i dokładnie 72-bajtowe', async () => {
    const { register } = setup();

    await expect(register.execute('ania', '12345678')).resolves.toBeDefined();
    await expect(register.execute('bartek', 'a'.repeat(72))).resolves.toBeDefined();
  });
});

describe('LoginUserUseCase', () => {
  it('loguje przy poprawnym loginie i haśle (login bez rozróżniania wielkości liter)', async () => {
    const { register, login } = setup();
    await register.execute('ania', 'tajne-haslo');

    await expect(login.execute('Ania ', 'tajne-haslo')).resolves.toMatchObject({ login: 'ania' });
  });

  it('ten sam błąd dla złego hasła i nieistniejącego konta', async () => {
    const { register, login } = setup();
    await register.execute('ania', 'tajne-haslo');

    const wrongPassword = login.execute('ania', 'zle-haslo');
    const unknownUser = login.execute('nikt', 'tajne-haslo');

    await expect(wrongPassword).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(unknownUser).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(login.execute('nikt', 'x')).rejects.toThrow('Nieprawidłowy login lub hasło.');
  });
});
