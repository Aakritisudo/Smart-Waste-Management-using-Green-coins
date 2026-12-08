import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

// Password hashing with scrypt (built into Node, no extra package needed).
const scryptAsync = promisify(scrypt);

export async function hashPassword(pw) {
  const salt = randomBytes(16);
  const key = await scryptAsync(String(pw), salt, 64);
  return `s1$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(pw, stored) {
  try {
    const [v, saltHex, keyHex] = String(stored || '').split('$');
    if (v !== 's1' || !saltHex || !keyHex) return false;
    const key = await scryptAsync(String(pw), Buffer.from(saltHex, 'hex'), 64);
    const want = Buffer.from(keyHex, 'hex');
    return key.length === want.length && timingSafeEqual(key, want);
  } catch { return false; }
}

// Used when the email is unknown, so login takes the same time either way.
export const DUMMY_HASH = `s1$${'00'.repeat(16)}$${'00'.repeat(64)}`;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
