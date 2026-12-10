/** Registration with a login that already exists. */
export class LoginTakenError extends Error {
  constructor(login: string) {
    super(`Login "${login}" jest już zajęty.`);
    this.name = 'LoginTakenError';
    Object.setPrototypeOf(this, LoginTakenError.prototype);
  }
}

/**
 * Wrong login or wrong password. One generic message on purpose:
 * it must not reveal whether the account exists.
 */
export class InvalidCredentialsError extends Error {
  constructor() {
    super('Nieprawidłowy login lub hasło.');
    this.name = 'InvalidCredentialsError';
    Object.setPrototypeOf(this, InvalidCredentialsError.prototype);
  }
}

/** Login or password does not meet the rules (message is shown to the user). */
export class AuthValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthValidationError';
    Object.setPrototypeOf(this, AuthValidationError.prototype);
  }
}
