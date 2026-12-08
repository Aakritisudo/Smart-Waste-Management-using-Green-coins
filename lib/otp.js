import crypto from 'crypto';
import { secret } from './secrets';

export const OTP_TTL = 5 * 60 * 1000; // 5 minutes
export const MAX_ATTEMPTS = 5;
export const COOLDOWN = 30;           // seconds between sends
export const MAX_SENDS_PER_HOUR = 5;

export const genOtp = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');
export const hashOtp = (phone, otp) =>
  crypto.createHmac('sha256', secret('OTP_SECRET', 'dev-only-otp-secret')).update(`${phone}:${otp}`).digest('hex');
export function safeEqual(a, b) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
export { normalizePhone } from './phone.js';
