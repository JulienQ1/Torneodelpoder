'use client';

import { useRouter } from 'next/navigation';
import { Card, SectionLabel, Spinner } from '@/shared/components/ui';
import Aurora from '@/shared/components/reactbits/Backgrounds/Aurora';
import { MODE_THEMES } from '@/features/teams/client/modeTheme';
import type { GameMode } from '@/features/teams/domain/teams';
import { useRoomSocket } from '../useRoomSocket';
import { clearSession } from '../session';
import { emitAck } from '../socket';
import { RoomHeader } from './RoomHeader';
import { Lobby } from './Lobby';
import { MatchStage } from './MatchStage';
import { Bracket } from './Bracket';
import { WinnerScreen } from './WinnerScreen';

export function RoomView({ roomId }: { roomId: string }) {
  const router = useRouter();
  const controller = useRoomSocket(roomId);
  const { snapshot, participantId, connected, closed, notices, dismissNotice } = controller;

  const leave = () => {
    emitAck('room:leave', { roomId }).catch(() => undefined);
    clearSession();
    router.push('/');
  };

  if (closed) {
    return (
      <Centered>
        <Card className="max-w-md p-8 text-center">
          <h2 className="text-lg font-semibold">Room fermée</h2>
          <p className="mt-2 text-sm text-slate-400">{closed}</p>
          <button
            onClick={() => router.push('/')}
            className="mt-5 text-sm font-medium text-brand-300 hover:text-brand-200"
          >
            ← Retour à l’accueil
          </button>
        </Card>
      </Centered>
    );
  }

  if (!snapshot) {
    return (
      <Centered>
        <div className="flex items-center gap-3 text-slate-400">
          <Spinner className="h-5 w-5" />
          {connected ? 'Connexion à la room…' : 'Connexion…'}
        </div>
      </Centered>
    );
  }

  const isAdmin = snapshot.adminId === participantId;

  return (
    <main className="relative min-h-screen overflow-hidden">
      <ModeBackdrop mode={snapshot.mode} />
      <div className="relative mx-auto max-w-6xl px-4 py-5">
      <RoomHeader snapshot={snapshot} connected={connected} onLeave={leave} />

      {notices.length > 0 && (
        <div className="mt-4 space-y-2">
          {notices.map((n) => (
            <button
              key={n.id}
              onClick={() => dismissNotice(n.id)}
              className={
                n.level === 'error'
                  ? 'block w-full rounded-lg border border-rose-800/50 bg-rose-950/40 px-4 py-2 text-left text-sm text-rose-200'
                  : 'block w-full rounded-lg border border-slate-700 bg-slate-900/60 px-4 py-2 text-left text-sm text-slate-300'
              }
            >
              {n.message}
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 space-y-8">
        {snapshot.phase === 'lobby' && (
          <Lobby snapshot={snapshot} controller={controller} isAdmin={isAdmin} />
        )}

        {snapshot.phase === 'in-progress' && snapshot.tournament && (
          <>
            <MatchStage snapshot={snapshot} controller={controller} isAdmin={isAdmin} />
            {(isAdmin || snapshot.settings.bracketVisibleToAll) && (
              <section>
                <SectionLabel className="mb-3">
                  Tableau{!snapshot.settings.bracketVisibleToAll && isAdmin ? ' · visible par toi seul' : ''}
                </SectionLabel>
                <Bracket tournament={snapshot.tournament} />
              </section>
            )}
          </>
        )}

        {snapshot.phase === 'finished' && snapshot.tournament && (
          <>
            <WinnerScreen
              tournament={snapshot.tournament}
              mode={snapshot.mode}
              isAdmin={isAdmin}
              onNewRoom={() => {
                clearSession();
                router.push('/');
              }}
            />
            <section>
              <SectionLabel className="mb-3">Tableau final</SectionLabel>
              <Bracket tournament={snapshot.tournament} />
            </section>
          </>
        )}
      </div>
      </div>
    </main>
  );
}

/** The home page's mode-tinted aurora, softer, behind the room header. */
function ModeBackdrop({ mode }: { mode: GameMode }) {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 h-[22rem] opacity-40"
      style={{
        maskImage: 'linear-gradient(to bottom, black 30%, transparent)',
        WebkitMaskImage: 'linear-gradient(to bottom, black 30%, transparent)',
      }}
      aria-hidden
    >
      <Aurora colorStops={MODE_THEMES[mode].gradient} amplitude={0.9} blend={0.5} />
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">{children}</main>
  );
}
