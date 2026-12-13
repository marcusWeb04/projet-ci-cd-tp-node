import bcrypt from "bcryptjs";

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, stored: string): Promise<boolean>;
}

export function createPasswordHasher(costFactor: number): PasswordHasher {
  return {
    hash: (plain) => bcrypt.hash(plain, costFactor),
    verify: (plain, stored) => bcrypt.compare(plain, stored),
  };
}
