import { requireAdmin } from '@/features/persistence/server/adminAuth';
import { deleteArchivedTournament } from '@/features/persistence/server/tournamentArchive';

export const dynamic = 'force-dynamic';

/** Site admin only: delete one archived tournament. */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { roomId } = await params;
  const deleted = await deleteArchivedTournament(roomId);
  if (!deleted) return Response.json({ error: 'Tournament not found.' }, { status: 404 });
  return Response.json({ deleted: true });
}
