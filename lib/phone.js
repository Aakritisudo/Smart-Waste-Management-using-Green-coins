// Accepts 9876543210, +91 98765 43210, 09876543210 -> "+919876543210"
export function normalizePhone(raw) {
  const d = String(raw || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(d) ? '+91' + d : null;
}
