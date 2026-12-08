// Phones listed in env become officers/workers when they sign in (same pattern as ADMIN_PHONES).
const list = name => (process.env[name] || '').split(',').map(x => x.trim()).filter(Boolean);
// Phones are compared by their last 10 digits, so 9876543210, +919876543210 and +91 98765 43210 all match.
const last10 = x => String(x || '').replace(/\D/g, '').slice(-10);
const phones = name => list(name).map(last10);
export function roleForPhone(phone) {
  const p = last10(phone);
  if (p.length !== 10) return null;
  if (phones('ADMIN_PHONES').includes(p)) return 'ADMIN';
  if (phones('MUNICIPAL_PHONES').includes(p)) return 'MUNICIPAL';
  if (phones('WORKER_PHONES').includes(p)) return 'WORKER';
  return null;
}
// Google accounts have no phone, so staff can also be listed by email (comma-separated).
const emails = name => list(name).map(x => x.toLowerCase());
export function roleForEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return null;
  if (emails('ADMIN_EMAILS').includes(e)) return 'ADMIN';
  if (emails('MUNICIPAL_EMAILS').includes(e)) return 'MUNICIPAL';
  if (emails('WORKER_EMAILS').includes(e)) return 'WORKER';
  return null;
}
export const homeForRole = role => role === 'ADMIN' ? '/admin' : role === 'MUNICIPAL' ? '/municipal' : role === 'WORKER' ? '/worker' : '/dashboard';
export const isOfficer = u => u.role === 'MUNICIPAL' || u.role === 'ADMIN';
