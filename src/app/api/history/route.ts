import { requireAdmin } from '@/features/persistence/server/adminAuth';
import { deleteAllArchivedTournaments } from '@/features/persistence/server/tournamentArchive';

export const dynamic = 'force-dynamic';

/** Site admin only: wipe every archived tournament. */
export async function DELETE(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const deleted = await deleteAllArchivedTournaments();
  return Response.json({ deleted });
}
