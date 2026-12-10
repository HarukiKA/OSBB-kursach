import crypto from 'crypto';

const KEY_LENGTH = 64;

export const hashPassword = (password: string): string => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `scrypt:${salt}:${derived}`;
};

export const verifyPassword = (password: string, storedHash: string): boolean => {
  if (storedHash.startsWith('scrypt:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) {
      return false;
    }
    const [, salt, keyHex] = parts;
    const derived = crypto.scryptSync(password, salt, KEY_LENGTH);
    const storedKey = Buffer.from(keyHex, 'hex');
    if (derived.length !== storedKey.length) {
      return false;
    }
    return crypto.timingSafeEqual(derived, storedKey);
  }

  // Fallback for seeded plain-text passwords in development databases
  const a = Buffer.from(password);
  const b = Buffer.from(storedHash);
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
};

