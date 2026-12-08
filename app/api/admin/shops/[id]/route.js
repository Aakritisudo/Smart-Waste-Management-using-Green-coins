import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/guard';
import { json, bad, parseBody } from '@/lib/http';
import { ShopDecision } from '@/lib/schemas';
export async function POST(req, { params }) {
  const { res } = await requireAdmin(); if (res) return res;
  const { data: b, res: invalid } = await parseBody(req, ShopDecision); if (invalid) return invalid;
  const r = await prisma.shop.updateMany({ where: { id: params.id, status: 'PENDING' }, data: { status: b.action === 'approve' ? 'APPROVED' : 'REJECTED', ...(b.action === 'approve' ? { offerText: 'Ask the shop for the offer' } : {}) } });
  return r.count ? json({ ok: true }) : bad('Already decided or not found', 409);
}
