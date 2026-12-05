'use client';

import { useEffect, useState } from 'react';
import type { RoomSnapshot } from '@/shared/types/room';
import type { RoomController } from '../useRoomSocket';
import { Button, Card } from '@/shared/components/ui';
import { currentMatch, currentRound, progress, song } from '@/features/tournament/client/selectors';
import { Contender } from './Contender';
import { TieBreakPanel } from './TieBreakPanel';
import { CountdownTimer } from './CountdownTimer';
import { TeamBadge } from '@/features/teams/client/TeamBadge';
import { MODE_THEMES, withAlpha } from '@/features/teams/client/modeTheme';
import { roundLabel } from '@/features/tournament/client/roundLabel';
import GradientText from '@/shared/components/reactbits/TextAnimations/GradientText';
import { SectionLabel } from '@/shared/components/ui';
import {
  hasFreeSeat,
  membersByTeam,
  TEAM_PALETTE,
  teamById,
} from '@/features/teams/domain/teams';

export function MatchStage({
  snapshot,
  controller,
  isAdmin,
}: {
  snapshot: RoomSnapshot;
  controller: RoomController;
  isAdmin: boolean;
}) {
  const t = snapshot.tournament!;
  const match = currentMatch(t);
  const round = currentRound(t);
  const [pendingVote, setPendingVote] = useState<'A' | 'B' | null>(null);
  const myVote = pendingVote ?? snapshot.myBallot;
  // Drop the optimistic value once the server's ballot changes (ours or a partner's).
  useEffect(() => setPendingVote(null), [snapshot.myBallot]);
  const [busy, setBusy] = useState(false);
  const [previewSide, setPreviewSide] = useState<'A' | 'B' | null>(null);
  // Participant-side local reveal of blurred artwork ("click to reveal").
  const [mediaRevealed, setMediaRevealed] = useState<{ A: boolean; B: boolean }>({
    A: false,
    B: false,
  });
  const matchId = match?.id;
  useEffect(() => {
    setPreviewSide(null);
    setPendingVote(null);
    setMediaRevealed({ A: false, B: false });
  }, [matchId]);

  if (!match) {
    return <Card className="p-8 text-center text-slate-400">Préparation du prochain duel…</Card>;
  }

  const songA = song(t, match.songAId);
  const songB = song(t, match.songBId);
  if (!songA || !songB) {
    return <Card className="p-8 text-center text-slate-400">Chargement des concurrents…</Card>;
  }

  const { a, b, votedCount, voters, hidden: votesHidden } = snapshot.voteTally;
  const revealed = snapshot.revealed;
  const tied = snapshot.awaitingTieBreak;
  const prog = progress(t);
  const allVoted = snapshot.allVoted;

  // Winner side once revealed and not a tie.
  const duo = snapshot.mode === 'duo';
  const me = snapshot.participants.find((p) => p.id === controller.participantId) ?? null;
  const myTeam = duo ? teamById(me?.teamId) : null;
  // Duo players without a pair (late joiners) can't vote until they take a seat.
  const needsDuo = duo && !myTeam;

  const winnerSide: 'A' | 'B' | null = revealed && !tied ? (a >= b ? 'A' : 'B') : null;

  // Artwork blurred for participants until they reveal it (or the admin reveals
  // the match). The room admin and the site admin always see the artwork.
  const mediaHidden =
    snapshot.settings.hideMedia && !isAdmin && !snapshot.siteAdmin && !revealed;
  const showVotes = !votesHidden; // server already redacted for participants

  async function vote(side: 'A' | 'B') {
    if (revealed) return;
    setPendingVote(side);
    try {
      await controller.actions.vote(side);
    } catch {
      setPendingVote(null);
    }
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <SectionLabel>
            {round?.isSuddenDeath ? '⚡ ' : ''}
            {roundLabel(round?.name, round?.isSuddenDeath)}
          </SectionLabel>
          <h2 className="mt-1 text-2xl sm:text-3xl">
            <GradientText
              colors={MODE_THEMES[snapshot.mode].gradient}
              animationSpeed={6}
              className="!mx-0"
            >
              <span className="font-black">
                {revealed
                  ? 'Résultat'
                  : round?.isSuddenDeath
                    ? 'Gagne ou rentre chez toi'
                    : 'À vous de voter'}
              </span>
            </GradientText>
          </h2>
        </div>
        <div className="flex items-center gap-3">
          {snapshot.deadline && !revealed && !tied && (
            <CountdownTimer deadline={snapshot.deadline} />
          )}
          <div className="text-right text-xs text-slate-500">
            Duel {prog.done + 1} / {prog.total}
            <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${MODE_THEMES[snapshot.mode].badgeClass}`}
                style={{ width: `${(prog.done / prog.total) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid items-stretch gap-4 sm:grid-cols-[1fr_auto_1fr]">
        <Contender
          song={songA}
          side="A"
          votes={a}
          totalVotes={a + b}
          showVotes={showVotes}
          myVote={myVote}
          disabled={revealed || needsDuo}
          onVote={vote}
          accent="brand"
          outcome={winnerSide === null ? null : winnerSide === 'A' ? 'winner' : 'loser'}
          mediaHidden={mediaHidden && !mediaRevealed.A}
          onRevealMedia={() => setMediaRevealed((s) => ({ ...s, A: true }))}
          previewOpen={previewSide === 'A'}
          onTogglePreview={() => setPreviewSide((s) => (s === 'A' ? null : 'A'))}
        />
        <div className="flex items-center justify-center">
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-black text-white shadow-lg ring-4 ring-slate-950 ${MODE_THEMES[snapshot.mode].badgeClass}`}
          >
            VS
          </span>
        </div>
        <Contender
          song={songB}
          side="B"
          votes={b}
          totalVotes={a + b}
          showVotes={showVotes}
          myVote={myVote}
          disabled={revealed || needsDuo}
          onVote={vote}
          accent="pink"
          outcome={winnerSide === null ? null : winnerSide === 'B' ? 'winner' : 'loser'}
          mediaHidden={mediaHidden && !mediaRevealed.B}
          onRevealMedia={() => setMediaRevealed((s) => ({ ...s, B: true }))}
          previewOpen={previewSide === 'B'}
          onTogglePreview={() => setPreviewSide((s) => (s === 'B' ? null : 'B'))}
        />
      </div>

      {/* Site owner (ADMIN_TOKEN): who voted for what, in any room. */}
      {snapshot.ballots && (
        <AdminBallots
          participants={snapshot.participants}
          ballots={snapshot.ballots}
          titleA={songA?.title ?? 'A'}
          titleB={songB?.title ?? 'B'}
        />
      )}

      {/* Who has voted (progress, never reveals the choice). */}
      {!revealed && (
        duo ? (
          <DuoVoterStatus
            participants={snapshot.participants}
            votedTeamIds={snapshot.votedTeamIds}
            votedCount={votedCount}
            voters={voters}
          />
        ) : (
          <VoterStatus
            participants={snapshot.participants}
            votedIds={snapshot.votedParticipantIds}
            votedCount={votedCount}
            voters={voters}
          />
        )
      )}

      {/* Tie handling */}
      {tied && isAdmin && (
        <TieBreakPanel songA={songA} songB={songB} onResolve={controller.actions.resolveTie} />
      )}
      {tied && !isAdmin && (
        <Card className="border-amber-700/40 bg-amber-950/20 p-4 text-center text-sm text-amber-200">
          Égalité — l’admin choisit le gagnant.
        </Card>
      )}

      {/* Admin controls */}
      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {snapshot.canGoBack && (
              <Button
                size="md"
                variant="ghost"
                onClick={() => run(controller.actions.goBack)}
                loading={busy}
              >
                ← Revenir
              </Button>
            )}
          </div>

          {!revealed && (
            <div className="flex items-center gap-2">
              {!allVoted && (
                <Button
                  size="md"
                  variant="ghost"
                  onClick={() => run(() => controller.actions.reveal(true))}
                  loading={busy}
                >
                  Révéler quand même
                </Button>
              )}
              <Button
                size="lg"
                onClick={() => run(() => controller.actions.reveal(false))}
                loading={busy}
                disabled={!allVoted}
                className={`${MODE_THEMES[snapshot.mode].badgeClass} hover:brightness-110`}
                title={!allVoted ? 'En attente de tous les votes' : undefined}
              >
                Révéler les votes ({votedCount}/{voters})
              </Button>
            </div>
          )}

          {revealed && !tied && (
            <Button
              size="lg"
              className={`${MODE_THEMES[snapshot.mode].badgeClass} hover:brightness-110`}
              onClick={() => run(controller.actions.next)}
              loading={busy}
            >
              Duel suivant →
            </Button>
          )}
        </div>
      )}

      {/* Duo: late joiner without a pair picks a free seat. */}
      {needsDuo && !revealed && (
        <LateJoinDuo
          participants={snapshot.participants}
          onJoin={(id) => controller.actions.joinTeam(id).catch(() => undefined)}
        />
      )}

      {/* Duo: whose ballot this is. */}
      {myTeam && !revealed && (
        <p
          className="rounded-xl border px-3 py-2 text-center text-xs"
          style={{
            borderColor: withAlpha(myTeam.color, 0.4),
            backgroundColor: withAlpha(myTeam.color, 0.08),
            color: myTeam.color,
          }}
        >
          {myTeam.emoji} Bulletin du duo {myTeam.name} —{' '}
          {myVote
            ? `votre choix : chanson ${myVote}. Ton partenaire le voit et peut le changer.`
            : 'aucun choix pour l’instant. Mettez-vous d’accord !'}
        </p>
      )}

      {/* Participant hints */}
      {!isAdmin && !revealed && !duo && (
        <p className="text-center text-xs text-slate-500">
          {myVote
            ? 'Vote enregistré — tu peux encore changer jusqu’à la révélation.'
            : 'Choisis ta musique préférée.'}
        </p>
      )}
      {!isAdmin && revealed && !tied && (
        <p className="text-center text-xs text-slate-500">
          Résultat révélé — en attente du prochain duel…
        </p>
      )}
    </div>
  );
}

function VoterStatus({
  participants,
  votedIds,
  votedCount,
  voters,
}: {
  participants: RoomSnapshot['participants'];
  votedIds: string[];
  votedCount: number;
  voters: number;
}) {
  const voted = new Set(votedIds);
  const connected = participants.filter((p) => p.connected);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/40 px-3 py-2">
      <span className="text-xs font-medium text-slate-400">
        Votes : {votedCount}/{voters}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {connected.map((p) => (
          <span
            key={p.id}
            className={
              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ' +
              (voted.has(p.id)
                ? 'bg-emerald-950/50 text-emerald-300'
                : 'bg-slate-800 text-slate-400')
            }
            title={voted.has(p.id) ? 'A voté' : 'Pas encore voté'}
          >
            <span
              className={
                'h-1.5 w-1.5 rounded-full ' +
                (voted.has(p.id) ? 'bg-emerald-400' : 'bg-slate-500')
              }
            />
            {p.nickname}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Site-admin panel: each player's ballot, grouped by song. Only rendered when
 * the server sent `ballots`, which it does for a verified ADMIN_TOKEN only.
 */
function AdminBallots({
  participants,
  ballots,
  titleA,
  titleB,
}: {
  participants: RoomSnapshot['participants'];
  ballots: Record<string, 'A' | 'B'>;
  titleA: string;
  titleB: string;
}) {
  const bySide = { A: [] as string[], B: [] as string[] };
  const waiting: string[] = [];
  for (const p of participants) {
    const side = ballots[p.id];
    if (side) bySide[side].push(p.nickname);
    else if (p.connected) waiting.push(p.nickname);
  }
  const column = (side: 'A' | 'B', title: string, names: string[]) => (
    <div className="min-w-0 flex-1">
      <p
        className={
          'truncate text-xs font-semibold ' + (side === 'A' ? 'text-brand-300' : 'text-pink-300')
        }
      >
        {title} · {names.length}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {names.length === 0 ? (
          <span className="text-xs text-slate-500">Personne</span>
        ) : (
          names.map((n, i) => (
            <span
              key={`${n}-${i}`}
              className={
                'rounded-full px-2 py-0.5 text-[11px] font-medium ' +
                (side === 'A'
                  ? 'bg-brand-500/15 text-brand-200'
                  : 'bg-pink-500/15 text-pink-200')
              }
            >
              {n}
            </span>
          ))
        )}
      </div>
    </div>
  );
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-950/10 px-4 py-3">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
        👁 Vision admin · votes de chaque joueur
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
        {column('A', titleA, bySide.A)}
        {column('B', titleB, bySide.B)}
      </div>
      {waiting.length > 0 && (
        <p className="mt-2 text-xs text-slate-500">En attente : {waiting.join(', ')}</p>
      )}
    </div>
  );
}

/** Duo-mode vote tracker: one chip per active duo, lit once its ballot is in. */
function DuoVoterStatus({
  participants,
  votedTeamIds,
  votedCount,
  voters,
}: {
  participants: RoomSnapshot['participants'];
  votedTeamIds: string[];
  votedCount: number;
  voters: number;
}) {
  const voted = new Set(votedTeamIds);
  const byTeam = membersByTeam(participants.filter((p) => p.connected));
  const nameOf = new Map(participants.map((p) => [p.id, p.nickname]));
  const teams = TEAM_PALETTE.filter((t) => byTeam.has(t.id));
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/40 px-3 py-2">
      <span className="text-xs font-medium text-slate-400">
        Duos ayant voté : {votedCount}/{voters}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {teams.map((t) => {
          const done = voted.has(t.id);
          return (
            <span
              key={t.id}
              className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] transition"
              style={{
                color: done ? t.color : '#94a3b8',
                borderColor: withAlpha(t.color, done ? 0.6 : 0.2),
                backgroundColor: withAlpha(t.color, done ? 0.15 : 0.04),
              }}
              title={done ? 'Bulletin déposé' : 'En réflexion…'}
            >
              {done ? '✓' : '…'} {t.name}
              <span className="text-slate-500">
                ({(byTeam.get(t.id) ?? []).map((id) => nameOf.get(id)).join(' & ')})
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Lets a duo-mode player who arrived mid-game take a free seat in a duo. */
function LateJoinDuo({
  participants,
  onJoin,
}: {
  participants: RoomSnapshot['participants'];
  onJoin: (teamId: string) => void;
}) {
  const open = TEAM_PALETTE.filter((t) => hasFreeSeat(participants, t.id));
  return (
    <Card className="space-y-2 p-4 text-center">
      <p className="text-sm text-slate-300">Rejoins un duo pour voter :</p>
      <div className="flex flex-wrap justify-center gap-2">
        {open.slice(0, 6).map((t) => (
          <button key={t.id} onClick={() => onJoin(t.id)} className="transition hover:scale-105">
            <TeamBadge teamId={t.id} />
          </button>
        ))}
      </div>
    </Card>
  );
}
