'use client';

import { useState } from 'react';
import type { Participant } from '@/shared/types/room';
import { Button, Card } from '@/shared/components/ui';
import {
  membersByTeam,
  TEAM_PALETTE,
  TEAM_SIZE,
  type TeamDefinition,
} from '@/features/teams/domain/teams';
import { withAlpha } from './modeTheme';

/**
 * Lobby view of duo mode: every formed duo with its members, one empty duo to
 * open, and the players still waiting for a partner. Anyone can join or leave
 * a duo; the admin can pair everyone left over in one click.
 */
export function DuoPanel({
  participants,
  meId,
  isAdmin,
  onJoin,
  onAutoPair,
}: {
  participants: Participant[];
  meId: string | null;
  isAdmin: boolean;
  onJoin: (teamId: string | null) => Promise<void>;
  onAutoPair: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const byTeam = membersByTeam(participants);
  const nameOf = new Map(participants.map((p) => [p.id, p.nickname]));
  const me = participants.find((p) => p.id === meId) ?? null;
  const unassigned = participants.filter((p) => !p.teamId);

  // Formed duos, then one empty duo so players can open a new pair.
  const formed = TEAM_PALETTE.filter((t) => (byTeam.get(t.id)?.length ?? 0) > 0);
  const firstEmpty = TEAM_PALETTE.find((t) => !byTeam.has(t.id));
  const shown: TeamDefinition[] = firstEmpty ? [...formed, firstEmpty] : formed;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Les duos</h3>
          <p className="text-xs text-slate-400">
            Un duo = un bulletin partagé. L’un ou l’autre peut voter pour les deux.
          </p>
        </div>
        {isAdmin && unassigned.length > 0 && (
          <Button size="sm" variant="secondary" loading={busy} onClick={() => run(onAutoPair)}>
            🎲 Former les duos
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {shown.map((team) => {
          const members = byTeam.get(team.id) ?? [];
          const mine = me?.teamId === team.id;
          const full = members.length >= TEAM_SIZE;
          return (
            <div
              key={team.id}
              className="rounded-xl border p-3 transition"
              style={{
                borderColor: withAlpha(team.color, mine ? 0.8 : 0.3),
                backgroundColor: withAlpha(team.color, mine ? 0.14 : 0.06),
                boxShadow: mine ? `0 0 24px ${withAlpha(team.color, 0.25)}` : undefined,
              }}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-bold" style={{ color: team.color }}>
                  {team.emoji} {members.length === 0 ? 'Nouveau duo' : `Duo ${team.name}`}
                </span>
                <span className="text-[11px] text-slate-400">
                  {members.length}/{TEAM_SIZE}
                </span>
              </div>

              <ul className="mb-3 min-h-[2.5rem] space-y-1 text-sm text-slate-200">
                {members.map((id) => (
                  <li key={id} className="truncate">
                    {nameOf.get(id)}
                    {id === meId && <span className="text-slate-500"> (toi)</span>}
                  </li>
                ))}
                {Array.from({ length: TEAM_SIZE - members.length }, (_, i) => (
                  <li key={`slot-${i}`} className="italic text-slate-600">
                    place libre
                  </li>
                ))}
              </ul>

              {mine ? (
                <button
                  onClick={() => run(() => onJoin(null))}
                  disabled={busy}
                  className="w-full rounded-lg bg-slate-800 py-1.5 text-xs text-slate-300 transition hover:bg-slate-700"
                >
                  Quitter ce duo
                </button>
              ) : (
                <button
                  onClick={() => run(() => onJoin(team.id))}
                  disabled={busy || full}
                  className="w-full rounded-lg py-1.5 text-xs font-semibold text-slate-950 transition disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ backgroundColor: team.color }}
                >
                  {full ? 'Complet' : members.length === 0 ? 'Ouvrir ce duo' : 'Rejoindre'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {unassigned.length > 0 && (
        <p className="text-xs text-slate-400">
          <span className="font-medium text-slate-300">Sans duo :</span>{' '}
          {unassigned.map((p) => p.nickname).join(', ')}
          <span className="text-slate-500"> — appariés automatiquement au lancement.</span>
        </p>
      )}
      {error && <p className="text-xs text-rose-300">{error}</p>}
    </Card>
  );
}
