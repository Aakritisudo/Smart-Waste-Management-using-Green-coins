import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/guard';
import { expireStale } from '@/lib/wallet';
import { istDayStart } from '@/lib/limits';
import { json, bad, parseBody } from '@/lib/http';
import { ShopUpdate } from '@/lib/schemas';

export async function GET() {
  const { user, res } = await requireUser(); if (res) return res;
  const shop = await prisma.shop.findUnique({ where: { ownerId: user.id } });
  if (!shop) return json({ shop: null });
  await expireStale();
  const [today, total, recent] = await Promise.all([
    prisma.redemption.count({ where: { shopId: shop.id, status: 'REDEEMED', redeemedAt: { gte: istDayStart() } } }),
    prisma.redemption.count({ where: { shopId: shop.id, status: 'REDEEMED' } }),
    prisma.redemption.findMany({ where: { shopId: shop.id, status: 'REDEEMED' }, orderBy: { redeemedAt: 'desc' }, take: 10, select: { id: true, code: true, coins: true, redeemedAt: true } }),
  ]);
  return json({ shop: { id: shop.id, name: shop.name, status: shop.status, offerText: shop.offerText, coinCost: shop.coinCost, dailyLimit: shop.dailyLimit, paused: shop.paused }, stats: { today, total }, recent });
}

export async function PATCH(req) {
  const { user, res } = await requireUser(); if (res) return res;
  const shop = await prisma.shop.findUnique({ where: { ownerId: user.id } });
  if (!shop || shop.status !== 'APPROVED') return bad('Your shop is not approved yet', 403);
  const { data, res: invalid } = await parseBody(req, ShopUpdate); if (invalid) return invalid; // only the fields sent are present
  await prisma.shop.update({ where: { id: shop.id }, data });
  return json({ ok: true });
}
