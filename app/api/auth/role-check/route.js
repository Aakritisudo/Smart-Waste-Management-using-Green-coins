import { requireUser } from '@/lib/guard';
import { roleForEmail, roleForPhone } from '@/lib/roles';
import { json } from '@/lib/http';
export const dynamic = 'force-dynamic';

// Open /api/auth/role-check while signed in to see why a staff role is (not) applied.
// Shows only YOUR account and counts, never anyone else's email.
export async function GET() {
  const { user: u, res } = await requireUser();
  if (res) return res;
  const n = name => (process.env[name] || '').split(',').map(x => x.trim()).filter(Boolean).length;
  const email = (u.email || '').toLowerCase();
  const last10 = x => String(x || '').replace(/\D/g, '').slice(-10);
  const hasPhone = name => !!u.phone && (process.env[name] || '').split(',').map(last10).includes(last10(u.phone));
  const has = name => (process.env[name] || '').split(',').map(x => x.trim().toLowerCase()).includes(email);
  return json({
    signedInAs: u.email || u.phone,
    roleInDatabase: u.role,
    roleFromEnv: roleForEmail(u.email) || roleForPhone(u.phone) || null,
    emailListedIn: { ADMIN_EMAILS: has('ADMIN_EMAILS'), MUNICIPAL_EMAILS: has('MUNICIPAL_EMAILS'), WORKER_EMAILS: has('WORKER_EMAILS') },
    phoneListedIn: { ADMIN_PHONES: hasPhone('ADMIN_PHONES'), MUNICIPAL_PHONES: hasPhone('MUNICIPAL_PHONES'), WORKER_PHONES: hasPhone('WORKER_PHONES') },
    envVarsFoundOnServer: { ADMIN_EMAILS: n('ADMIN_EMAILS'), MUNICIPAL_EMAILS: n('MUNICIPAL_EMAILS'), WORKER_EMAILS: n('WORKER_EMAILS'), MUNICIPAL_PHONES: n('MUNICIPAL_PHONES') },
    tip: 'If envVarsFoundOnServer is 0, the variable is missing or the site was not redeployed after adding it. If it is above 0 but emailListedIn is false, the email does not match exactly.',
  });
}
