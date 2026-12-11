import { AuthValidationError } from '../errors/AuthErrors';

export const LOGIN_MIN_LENGTH = 3;
export const LOGIN_MAX_LENGTH = 32;
export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt uses only the first 72 bytes of a password — longer ones would be silently truncated. */
export const PASSWORD_MAX_BYTES = 72;

const LOGIN_PATTERN = /^[a-z0-9._-]+$/;

/** "  Ania " and "ania" are the same account. */
export function normalizeLogin(login: string): string {
  return login.trim().toLowerCase();
}

export function validateLogin(login: string): void {
  if (login.length < LOGIN_MIN_LENGTH || login.length > LOGIN_MAX_LENGTH) {
    throw new AuthValidationError(
      `Login musi mieć od ${LOGIN_MIN_LENGTH} do ${LOGIN_MAX_LENGTH} znaków.`,
    );
  }
  if (!LOGIN_PATTERN.test(login)) {
    throw new AuthValidationError('Login może zawierać tylko małe litery, cyfry oraz znaki . _ -');
  }
}

/** Length in UTF-8 bytes (Polish letters take 2 bytes). */
function utf8Length(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function validatePassword(password: string): void {
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new AuthValidationError(`Hasło musi mieć co najmniej ${PASSWORD_MIN_LENGTH} znaków.`);
  }
  if (utf8Length(password) > PASSWORD_MAX_BYTES) {
    throw new AuthValidationError(`Hasło może mieć najwyżej ${PASSWORD_MAX_BYTES} bajty.`);
  }
}
