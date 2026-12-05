import { teamById } from '@/features/teams/domain/teams';
import { cn } from '@/shared/lib/cn';
import { withAlpha } from './modeTheme';

/** A small pill in the duo's gemstone colour. Renders nothing without a team. */
export function TeamBadge({
  teamId,
  className,
  compact,
}: {
  teamId: string | null | undefined;
  className?: string;
  /** Dot only — for tight rows like the participant list. */
  compact?: boolean;
}) {
  const team = teamById(teamId);
  if (!team) return null;

  if (compact) {
    return (
      <span
        className={cn('inline-block h-2.5 w-2.5 flex-none rounded-full', className)}
        style={{ backgroundColor: team.color, boxShadow: `0 0 8px ${withAlpha(team.color, 0.7)}` }}
        title={`Duo ${team.name}`}
      />
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
        className,
      )}
      style={{
        color: team.color,
        borderColor: withAlpha(team.color, 0.45),
        backgroundColor: withAlpha(team.color, 0.12),
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: team.color }} />
      {team.name}
    </span>
  );
}
