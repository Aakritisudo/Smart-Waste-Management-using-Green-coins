// Request-body schemas (zod). One place for every rule the API enforces on client input.
// Messages are shown to users as-is, so they match the wording the UI already used.
import { z } from 'zod';
import { CATEGORIES, PICKUP } from './config.js';
import { normalizePhone } from './phone.js';
import { parseDay } from './pickup.js';

// The first problem in a ZodError as a user-facing sentence. zod's own wording ("Required", "Expected string, received ...")
// is not for citizens, so anything without one of our custom messages becomes a plain "Invalid request".
const ZOD_DEFAULT = /^(Required|Invalid input|Expected .*|Invalid (enum value|literal value|discriminator value).*)$/;
export const firstError = err => { const m = err.issues[0]?.message; return !m || ZOD_DEFAULT.test(m) ? 'Invalid request' : m; };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Lenient string: anything that is not a string becomes '' (so "missing" and "wrong type" get the same friendly message).
const text = z.preprocess(v => (typeof v === 'string' ? v : v == null ? '' : String(v)), z.string());
const trimmed = text.transform(s => s.trim());
const category = z.string({ message: 'Choose a waste category' }).refine(c => Object.prototype.hasOwnProperty.call(CATEGORIES, c), 'Choose a waste category');

export const phone = text.transform(v => normalizePhone(v)).refine(v => v !== null, 'Enter a valid 10-digit Indian mobile number');
const email = trimmed.transform(s => s.toLowerCase());
const profile = {
  name: trimmed.refine(s => s.length >= 2 && s.length <= 60, 'Enter your full name'),
  city: trimmed.refine(s => s.length >= 1 && s.length <= 60, 'Enter your city and mohalla'),
  locality: trimmed.refine(s => s.length >= 1 && s.length <= 80, 'Enter your city and mohalla'),
};
const consent = z.any().refine(v => v === true, 'Please accept the program rules to continue'); // must be boolean true, not "true"

// ---- auth ----
export const LoginEmail = z.object({
  email: email.refine(s => EMAIL_RE.test(s), 'Enter your email and password'),
  password: text.refine(s => s.length > 0 && s.length <= 128, 'Enter your email and password'),
});
export const RegisterEmail = z.object({
  email: email.refine(s => EMAIL_RE.test(s) && s.length <= 120, 'Enter a valid email address'),
  password: text.refine(s => s.length >= 8, 'Password must be at least 8 characters').refine(s => s.length <= 128, 'Password is too long'),
  ...profile,
  consent,
});
export const SendOtp = z.discriminatedUnion('purpose', [
  z.object({ purpose: z.literal('login'), phone }),
  z.object({ purpose: z.literal('register'), phone, ...profile, consent }),
], { errorMap: () => ({ message: 'Invalid request' }) });
export const VerifyOtp = z.object({
  phone: text.transform(v => normalizePhone(v)).refine(v => v !== null, 'Enter the 6-digit code'),
  otp: text.refine(s => /^\d{6}$/.test(s), 'Enter the 6-digit code'),
  purpose: z.enum(['register', 'login'], { message: 'Enter the 6-digit code' }),
});

// ---- citizen ----
const ymd = z.string({ message: 'Choose a pickup day' }).refine(s => parseDay(s) !== null, 'Choose a pickup day');
export const PickupRequest = z.object({
  category,
  estKg: z.coerce.number({ message: `Quantity must be between ${PICKUP.minKg} and ${PICKUP.maxKg} kg` })
    .refine(n => Number.isFinite(n) && n >= PICKUP.minKg && n <= PICKUP.maxKg, `Quantity must be between ${PICKUP.minKg} and ${PICKUP.maxKg} kg`),
  day: ymd,
  note: trimmed.transform(s => s.slice(0, 200)).optional(),
});
export const PickupAction = z.object({ action: z.enum(['confirm', 'cancel'], { message: 'Unknown action' }) });
export const RedemptionRequest = z.object({ shopId: text });

// ---- worker ----
export const Weighing = z.object({
  kg: z.coerce.number({ message: `Weight must be between ${PICKUP.minKg} and ${PICKUP.maxKg} kg` })
    .refine(n => Number.isFinite(n) && n >= PICKUP.minKg && n <= PICKUP.maxKg, `Weight must be between ${PICKUP.minKg} and ${PICKUP.maxKg} kg`),
  code: trimmed,
});

// ---- municipal ----
export const MunicipalPickupAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('assign'), workerId: trimmed.refine(s => s.length > 0, 'Choose a collection worker') }),
  z.object({ action: z.literal('verify') }),
  z.object({ action: z.literal('cancel') }),
], { errorMap: () => ({ message: 'Unknown action' }) });
export const WorkerRemove = z.object({ workerId: trimmed });
export const WorkerAdd = z.object({ identifier: trimmed.refine(s => s.length >= 5, 'Enter the email or mobile number') });

// ---- shop ----
const clip = (max) => trimmed.transform(s => s.slice(0, max));
export const ShopApply = z.object({
  name: clip(80), ownerName: clip(60), address: clip(160), licence: clip(60),
  phone: text.transform(v => normalizePhone(v)),
}).superRefine((v, ctx) => {
  if (v.name.length < 2 || v.ownerName.length < 2 || v.address.length < 6 || v.licence.length < 4) ctx.addIssue({ code: 'custom', message: 'Please fill in every field' });
  else if (!v.phone) ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit mobile number' });
});
const int = (min, max, msg) => z.coerce.number().refine(n => Number.isInteger(n) && n >= min && n <= max, msg);
export const ShopUpdate = z.object({
  offerText: trimmed.refine(s => s.length >= 3 && s.length <= 80, 'Offer must be 3 to 80 characters').optional(),
  coinCost: int(20, 200, 'Coin cost must be 20 to 200').optional(),
  dailyLimit: int(1, 200, 'Daily limit must be 1 to 200').optional(),
  paused: z.coerce.boolean().optional(),
});
export const ShopVerify = z.object({ code: trimmed.transform(s => s.toUpperCase()) });

// ---- admin ----
export const ReviewDecision = z.discriminatedUnion('action', [
  z.object({ action: z.literal('approve') }),
  z.object({ action: z.literal('reject'), reason: trimmed.transform(s => s.slice(0, 200)).refine(s => s.length >= 3, 'Give the citizen a reason for rejecting') }),
], { errorMap: () => ({ message: 'Invalid action' }) });
export const ShopDecision = z.object({ action: z.enum(['approve', 'reject'], { message: 'Invalid action' }) });

// ---- query strings (invalid values fall back to the default instead of erroring) ----
export const AnalyticsQuery = z.object({ days: z.coerce.number().int().min(7).max(180).catch(30) });
export const PickupViewQuery = z.object({ view: z.enum(['open', 'overdue', 'collected', 'done']).catch('open') });
