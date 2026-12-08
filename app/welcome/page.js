import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { homeForRole } from '@/lib/roles';
import WelcomeScene from '@/components/WelcomeScene';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Welcome – Green Coins' };

export default async function Welcome() {
  const s = await getSession();
  const user = s && await prisma.user.findUnique({ where: { id: s.sub }, select: { name: true, role: true } });
  if (!user) redirect('/login');
  return (
    <>
      <link rel="preload" href="/vendor/three.min.js" as="script" />
      <WelcomeScene name={user.name.split(' ')[0]} home={homeForRole(user.role)} />
    </>
  );
}
