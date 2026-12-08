export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { prisma } from '@/lib/prisma';
import { json } from '@/lib/http';

const EMPTY = { households: 0, approvedPhotos: 0, coinsIssued: 0, redemptions: 0, partnerShops: 0, byCategory: {}, pickupsVerified: 0, kgDiverted: 0, kgByCategory: {} };

export async function GET() {
  try {
    const [households, approved, coins, redeemed, shops, byCat, diverted] = await Promise.all([
      prisma.user.count(), prisma.submission.count({ where: { status: 'APPROVED' } }),
      prisma.submission.aggregate({ where: { status: 'APPROVED' }, _sum: { coins: true } }),
      prisma.redemption.count({ where: { status: 'REDEEMED' } }), prisma.shop.count({ where: { status: 'APPROVED' } }),
      prisma.submission.groupBy({ by: ['category'], where: { status: 'APPROVED' }, _count: true }),
      prisma.pickup.groupBy({ by: ['category'], where: { status: 'VERIFIED' }, _sum: { collectedKg: true }, _count: true }),
    ]);
    return json({ households, approvedPhotos: approved, coinsIssued: coins._sum.coins || 0, redemptions: redeemed, partnerShops: shops, byCategory: Object.fromEntries(byCat.map(c => [c.category, c._count])),
      // weighed by collection workers and verified; never estimated
      pickupsVerified: diverted.reduce((n, d) => n + d._count, 0), kgDiverted: Math.round(diverted.reduce((n, d) => n + (d._sum.collectedKg || 0), 0) * 10) / 10,
      kgByCategory: Object.fromEntries(diverted.map(d => [d.category, Math.round((d._sum.collectedKg || 0) * 10) / 10])) });
  } catch (e) {
    console.error('[impact] database not reachable:', e.message);
    return json({ ...EMPTY, degraded: true });
  }
}
