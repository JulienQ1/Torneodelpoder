'use client';

import { MIN_ENTRANTS, planSuddenDeath } from '@/features/tournament/domain/suddenDeath';
import { Card } from '@/shared/components/ui';

/**
 * Explains, before the tournament starts, exactly how the current song count
 * will be balanced — the headline "no random byes" feature, made transparent.
 */
export function SuddenDeathPreview({ songCount }: { songCount: number }) {
  if (songCount < MIN_ENTRANTS) {
    return (
      <Card className="p-4 text-sm text-slate-400">
        Ajoute au moins {MIN_ENTRANTS} musiques pour voir le tableau.
      </Card>
    );
  }

  const plan = planSuddenDeath(songCount);

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Aperçu du tableau</h3>
        <span className="text-xs text-slate-500">{songCount} musiques</span>
      </div>

      {plan.isPerfectBracket ? (
        <p className="mt-2 text-sm text-emerald-300">
          Tableau parfait de {plan.bracketSize} — pas besoin de Mort Subite.
        </p>
      ) : (
        <div className="mt-3 space-y-2 text-sm">
          <Row label="Taille du tableau" value={`${plan.bracketSize}`} />
          <Row
            label="Duels de Mort Subite"
            value={`${plan.suddenDeathMatches} (${plan.songsInSuddenDeath} musiques)`}
            accent
          />
          <Row label="Qualifiées d’office" value={`${plan.byes}`} />
          <p className="pt-1 text-xs text-slate-500">
            {plan.songsInSuddenDeath} musiques s’affrontent en {plan.suddenDeathMatches}{' '}
            duels de Mort Subite ; {plan.eliminations} sont éliminées, ce qui laisse
            un tableau propre de {plan.bracketSize}.
          </p>
        </div>
      )}
    </Card>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-400">{label}</span>
      <span className={accent ? 'font-semibold text-brand-300' : 'font-medium text-slate-200'}>
        {value}
      </span>
    </div>
  );
}
