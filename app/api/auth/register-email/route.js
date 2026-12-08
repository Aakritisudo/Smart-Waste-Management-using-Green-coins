import { prisma } from '@/lib/prisma';
import { createSession } from '@/lib/auth';
import { hashPassword } from '@/lib/password';
import { rateLimit } from '@/lib/rate';
import { roleForEmail, homeForRole } from '@/lib/roles';
import { json, bad, tooMany, clientIp, parseBody } from '@/lib/http';
import { RegisterEmail } from '@/lib/schemas';

export async function POST(req) {
  const { data, res } = await parseBody(req, RegisterEmail); if (res) return res;
  const { email, password, name, city, locality } = data;

  const ip = rateLimit(`regmail:ip:${clientIp(req)}`, 10, 10 * 60e3);
  if (!ip.ok) return tooMany(ip.retryAfter);

  // Email is not verified here, so staff emails must sign in with Google (which verifies the email).
  if (roleForEmail(email)) return bad('This email is for staff. Please use "Continue with Google".', 403);

  const exists = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
  if (exists) return bad('This email is already registered. Please log in.', 409);

  let user;
  try {
    user = await prisma.user.create({ data: { email, name, city, locality, passwordHash: await hashPassword(password), role: 'CITIZEN' } });
  } catch (e) {
    if (e.code === 'P2002') return bad('This email is already registered. Please log in.', 409);
    throw e;
  }
  await createSession(user);
  return json({ ok: true, user: { name: user.name }, home: homeForRole(user.role) });
}
