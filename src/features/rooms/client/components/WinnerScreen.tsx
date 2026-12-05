'use client';

import type { Tournament } from '@/shared/types/tournament';
import { computeRanking } from '@/features/tournament/domain/ranking';
import { Card, SectionLabel } from '@/shared/components/ui';
import GradientText from '@/shared/components/reactbits/TextAnimations/GradientText';
import { cn } from '@/shared/lib/cn';
import { MODE_THEMES } from '@/features/teams/client/modeTheme';
import type { GameMode } from '@/features/teams/domain/teams';
import { Thumb, SourceBadge } from './SongThumb';

export function WinnerScreen({
  tournament,
  mode,
  isAdmin,
  onNewRoom,
}: {
  tournament: Tournament;
  mode: GameMode;
  isAdmin: boolean;
  onNewRoom: () => void;
}) {
  const champion = tournament.championId ? tournament.songs[tournament.championId] : null;
  if (!champion) return null;

  const ranking = computeRanking(tournament);
  const medals = ['🥇', '🥈', '🥉'];
  const theme = MODE_THEMES[mode];

  return (
    <Card className="animate-fade-in overflow-hidden">
      <div className="bg-gradient-to-b from-white/5 to-transparent p-8 text-center">
        <SectionLabel>🏆 Champion</SectionLabel>
        <div className="mx-auto mt-5 max-w-sm animate-pop">
          <div className="overflow-hidden rounded-2xl border border-white/20 shadow-2xl shadow-black/50">
            <Thumb song={champion} className="aspect-video w-full" />
          </div>
          <div className="mt-4 flex items-center justify-center gap-2">
            <SourceBadge source={champion.source} />
            {champion.artist && (
              <span className="text-sm text-slate-400">{champion.artist}</span>
            )}
          </div>
          <h2 className="mt-2 text-3xl">
            <GradientText colors={theme.gradient} animationSpeed={5}>
              <span className="font-black">{champion.title}</span>
            </GradientText>
          </h2>
        </div>

        <p className="mx-auto mt-4 max-w-md text-sm text-slate-400">
          Sacrée parmi {tournament.entrantCount} musiques en{' '}
          {Object.keys(tournament.matches).length} duels
          {tournament.suddenDeathMatchCount > 0 &&
            ` (dont ${tournament.suddenDeathMatchCount} de Mort Subite)`}
          .
        </p>

        {isAdmin && (
          <button
            onClick={onNewRoom}
            className={cn(
              'mt-6 h-12 rounded-xl px-6 font-bold text-white shadow-lg transition hover:brightness-110',
              theme.badgeClass,
            )}
          >
            Nouveau tournoi {theme.emoji}
          </button>
        )}
      </div>

      <div className="border-t border-white/10 p-5">
        <SectionLabel className="mb-3">Classement final</SectionLabel>
        <ol className="space-y-1.5">
          {ranking.map((r) => {
            const s = tournament.songs[r.songId];
            if (!s) return null;
            return (
              <li
                key={r.songId}
                className={
                  'flex items-center gap-3 rounded-lg px-2 py-1.5 ' +
                  (r.rank === 1 ? 'bg-brand-950/40' : '')
                }
              >
                <span className="w-8 flex-none text-center text-sm font-bold text-slate-400">
                  {medals[r.rank - 1] ?? `${r.rank}e`}
                </span>
                <Thumb song={s} className="h-8 w-14 flex-none rounded object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-100">{s.title}</p>
                  {s.artist && <p className="truncate text-xs text-slate-500">{s.artist}</p>}
                </div>
                <span className="flex-none text-xs text-slate-500">
                  {r.votes} vote{r.votes === 1 ? '' : 's'}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}
