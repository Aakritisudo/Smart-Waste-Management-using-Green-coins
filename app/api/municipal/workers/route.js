import { prisma } from '@/lib/prisma';
import { requireOfficer } from '@/lib/guard';
import { json, bad, parseBody } from '@/lib/http';
import { WorkerAdd, WorkerRemove } from '@/lib/schemas';
export async function GET() {
  const { res } = await requireOfficer(); if (res) return res;
  const [workers, load] = await Promise.all([
    prisma.user.findMany({ where: { role: 'WORKER' }, select: { id: true, name: true, phone: true }, orderBy: { name: 'asc' }, take: 200 }),
    prisma.pickup.groupBy({ by: ['workerId'], where: { status: 'ASSIGNED', workerId: { not: null } }, _count: true }),
  ]);
  const open = Object.fromEntries(load.map(l => [l.workerId, l._count]));
  return json({ workers: workers.map(w => ({ ...w, open: open[w.id] || 0 })) });
}

// Officers add or remove collection workers from the desk. Only plain citizens can be promoted to worker.
export async function POST(req) {
  const { res } = await requireOfficer(); if (res) return res;
  let raw; try { raw = await req.clone().json(); } catch { return bad('Invalid request'); }
  if (raw?.action === 'remove') {
    const { data: b, res: invalid } = await parseBody(req, WorkerRemove); if (invalid) return invalid;
    const w = await prisma.user.findFirst({ where: { id: b.workerId, role: 'WORKER' }, select: { id: true, name: true } });
    if (!w) return bad('Worker not found', 404);
    const open = await prisma.pickup.count({ where: { workerId: w.id, status: 'ASSIGNED' } });
    if (open) return bad(`${w.name} still has ${open} assigned pickup(s). Reassign or cancel them first.`, 409);
    await prisma.user.update({ where: { id: w.id }, data: { role: 'CITIZEN' } });
    return json({ ok: true });
  }
  const { data: b, res: invalid } = await parseBody(req, WorkerAdd); if (invalid) return invalid;
  const id = b.identifier;
  const digits = id.replace(/\D/g, '');
  const u = await prisma.user.findFirst({
    where: { OR: [{ email: { equals: id, mode: 'insensitive' } }, ...(digits.length >= 10 ? [{ phone: { endsWith: digits.slice(-10) } }] : [])] },
    select: { id: true, name: true, role: true },
  });
  if (!u) return bad('No account found. Ask them to sign in to Green Coins once (Google or OTP), then add them again.', 404);
  if (u.role === 'WORKER') return json({ ok: true, name: u.name, already: true });
  if (u.role !== 'CITIZEN') return bad(`${u.name} is already ${u.role.toLowerCase()} and cannot be made a worker here.`, 409);
  await prisma.user.update({ where: { id: u.id }, data: { role: 'WORKER' } });
  return json({ ok: true, name: u.name });
}
