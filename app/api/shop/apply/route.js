import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/guard';
import { json, bad, parseBody } from '@/lib/http';
import { ShopApply } from '@/lib/schemas';
export async function POST(req) {
  const { user, res } = await requireUser(); if (res) return res;
  const { data, res: invalid } = await parseBody(req, ShopApply); if (invalid) return invalid;
  const { name, ownerName, address, licence, phone } = data;
  if (await prisma.shop.findUnique({ where: { ownerId: user.id } })) return bad('You have already applied', 409);
  await prisma.shop.create({ data: { ownerId: user.id, name, ownerName, address, licence, phone } });
  return json({ ok: true });
}
