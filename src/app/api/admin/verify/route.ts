import { requireAdmin } from '@/features/persistence/server/adminAuth';

export const dynamic = 'force-dynamic';

/** Lets the history page check an admin key before showing delete buttons. */
export async function POST(req: Request) {
  return requireAdmin(req) ?? Response.json({ ok: true });
}
