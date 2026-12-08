import { NextResponse } from 'next/server';
import { firstError } from './schemas.js';
export const json = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export const bad = (error, status = 400) => json({ error }, status);
export const tooMany = retryAfter => json({ error: `Too many requests. Try again in ${retryAfter}s.`, retryAfter }, 429);
export const clientIp = req => req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';

// ---- request validation (zod) ----

// Validates already-parsed data. Returns { data } or { res } (a 400 response with the first problem).
export function parse(schema, input) {
  const r = schema.safeParse(input);
  return r.success ? { data: r.data } : { res: bad(firstError(r.error)) };
}
// Reads the JSON body and validates it. Usage: const { data, res } = await parseBody(req, Schema); if (res) return res;
export async function parseBody(req, schema) {
  let body; try { body = await req.json(); } catch { return { res: bad('Invalid request') }; }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return { res: bad('Invalid request') };
  return parse(schema, body);
}
