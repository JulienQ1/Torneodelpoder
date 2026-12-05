import { isPersistenceEnabled } from '@/features/persistence/server/prisma';
import { listArchivedTournaments } from '@/features/persistence/server/tournamentArchive';
import { isAdminConfigured } from '@/features/persistence/server/adminAuth';
import { HistoryView } from '@/features/persistence/client/HistoryView';

// Always render fresh — history changes as tournaments finish (or get deleted).
export const dynamic = 'force-dynamic';

export default async function HistoryPage() {
  const enabled = isPersistenceEnabled();
  const tournaments = enabled ? await listArchivedTournaments(50) : [];

  return (
    <HistoryView
      tournaments={tournaments}
      enabled={enabled}
      adminAvailable={enabled && isAdminConfigured()}
    />
  );
}
