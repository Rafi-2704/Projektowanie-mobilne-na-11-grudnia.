import bcrypt from 'bcryptjs';
import * as Crypto from 'expo-crypto';

import { IPasswordHasher } from '../../domain/repositories/IPasswordHasher';

// Hermes (the JS engine in the APK) lacks the Web Crypto API, causing bcryptjs
// to fail when searching for a secure randomness source during salt generation.
// Wiring up a cryptographically secure generator from expo-crypto.

bcrypt.setRandomFallback((length: number): number[] =>
  Array.from(Crypto.getRandomBytes(length))
);

// Cost 8 = 2^8 rounds. bcrypt is intentionally slow to resist brute-force
// attacks. The value was chosen by measuring on a real phone: in pure JS (Hermes)
// cost 10 took ~4.3 s per hash, cost 8 takes ~1 s. Passwords never leave the
// device, so cost 8 is a reasonable trade-off. The UI should still show a spinner.
export const BCRYPT_COST = 8;

export class BcryptPasswordHasher implements IPasswordHasher {
  constructor(private readonly cost: number = BCRYPT_COST) {}

  // Salt is automatically generated and embedded within the resulting hash. 
  hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.cost);
  }

  // Constant-time comparison to prevent timing attacks. 
  verify(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}
