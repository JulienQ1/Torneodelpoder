'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Input } from '@/shared/components/ui';
import { cn } from '@/shared/lib/cn';
import { emitAck } from '@/features/rooms/client/socket';
import { saveSession } from '@/features/rooms/client/session';
import { MODE_THEMES, withAlpha } from '@/features/teams/client/modeTheme';
import { TEAM_PALETTE, type GameMode } from '@/features/teams/domain/teams';
import Aurora from '@/shared/components/reactbits/Backgrounds/Aurora';
import GradientText from '@/shared/components/reactbits/TextAnimations/GradientText';
import RotatingText from '@/shared/components/reactbits/TextAnimations/RotatingText';
import SpotlightCard from '@/shared/components/reactbits/Components/SpotlightCard';

const MODE_DETAILS: Record<GameMode, string[]> = {
  solo: ['Chaque joueur vote pour sa chanson', 'Idéal pour les grands groupes', 'Révélation des votes en suspense'],
  duo: ['Formez des duos de 2 joueurs', 'Un seul bulletin partagé par duo', 'Mettez-vous d’accord… ou pas'],
};

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<GameMode>('solo');
  const [nickname, setNickname] = useState('');
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [invited, setInvited] = useState(false);

  const theme = MODE_THEMES[mode];

  // Pre-fill the room code from an invite link (e.g. /?join=Q7X2).
  useEffect(() => {
    const join = new URLSearchParams(window.location.search).get('join');
    if (join) {
      setCode(join.toUpperCase().trim());
      setInvited(true);
    }
  }, []);

  async function createRoom() {
    if (!nickname.trim()) return setError('Choisis un pseudo d’abord.');
    setBusy('create');
    setError(null);
    try {
      const { roomId, participantId } = await emitAck<
        [{ nickname: string; title?: string; mode: GameMode }],
        { roomId: string; participantId: string }
      >('room:create', { nickname: nickname.trim(), title: title.trim() || undefined, mode });
      saveSession({ roomId, participantId, nickname: nickname.trim() });
      router.push(`/room/${roomId}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  async function joinRoom() {
    if (!nickname.trim()) return setError('Choisis un pseudo d’abord.');
    if (!code.trim()) return setError('Entre le code de la room.');
    setBusy('join');
    setError(null);
    try {
      const { roomId, participantId } = await emitAck<
        [{ code: string; nickname: string }],
        { roomId: string; participantId: string }
      >('room:join', { code: code.trim(), nickname: nickname.trim() });
      saveSession({ roomId, participantId, nickname: nickname.trim() });
      router.push(`/room/${roomId}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      {/* Mode-tinted aurora behind the hero, fading into the page. */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[32rem] opacity-70"
        style={{
          maskImage: 'linear-gradient(to bottom, black 40%, transparent)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 40%, transparent)',
        }}
        aria-hidden
      >
        <Aurora colorStops={theme.gradient} amplitude={1.1} blend={0.55} />
      </div>

      <div className="relative mx-auto flex max-w-5xl flex-col items-center px-4 py-12 sm:py-20">
        {/* Hero */}
        <header className="mb-12 text-center">
          <p className="mb-4 inline-block rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200 backdrop-blur">
            🎵 Tournois musicaux en temps réel
          </p>
          <h1 className="text-5xl font-black tracking-tight sm:text-7xl">
            <GradientText colors={theme.gradient} animationSpeed={6}>
              {/* Weight on the text itself: GradientText's wrapper sets font-medium. */}
              <span className="font-black">Torneo del Poder</span>
            </GradientText>
          </h1>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-lg text-slate-200 sm:text-xl">
            <span>Faites s’affronter vos musiques</span>
            <RotatingText
              texts={['en solo', 'en duo', 'entre potes', 'en live']}
              mainClassName={cn(
                'overflow-hidden rounded-lg px-2.5 py-0.5 font-bold text-white',
                theme.badgeClass,
              )}
              rotationInterval={2200}
            />
          </div>
          <p className="mx-auto mt-4 max-w-2xl text-balance text-sm text-slate-400 sm:text-base">
            Importez une playlist YouTube ou Spotify, votez en direct, et laissez le
            bracket désigner le champion. N’importe quelle taille de playlist : la{' '}
            <span className="font-semibold text-slate-200">Mort Subite</span> équilibre
            le tableau, sans exemption au hasard.
          </p>
        </header>

        {invited && (
          <div className="mb-6 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm text-slate-100 backdrop-blur">
            Tu es invité dans la room{' '}
            <span className="font-mono font-bold tracking-widest">{code}</span> — choisis un
            pseudo et rejoins-la !
          </div>
        )}

        {/* Mode picker */}
        <section className="w-full">
          <h2 className="mb-3 text-center text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
            1 · Choisis ton mode
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {(['solo', 'duo'] as GameMode[]).map((m) => {
              const t = MODE_THEMES[m];
              const active = mode === m;
              const accent = t.gradient[0]!;
              return (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className="text-left transition-transform duration-200 hover:-translate-y-0.5"
                  aria-pressed={active}
                >
                  <SpotlightCard
                    className="h-full p-6 backdrop-blur"
                    spotlightColor={t.spotlight}
                  >
                    <div
                      className="pointer-events-none absolute inset-0 rounded-[inherit] border-2 transition"
                      style={{
                        borderColor: active ? withAlpha(accent, 0.9) : 'transparent',
                        boxShadow: active ? `0 0 40px ${withAlpha(accent, 0.25)}` : undefined,
                      }}
                    />
                    <div className="relative">
                      <div className="flex items-center justify-between">
                        <span className="text-3xl">{t.emoji}</span>
                        {active && (
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-xs font-bold text-white',
                              t.badgeClass,
                            )}
                          >
                            ✓ Sélectionné
                          </span>
                        )}
                      </div>
                      <h3 className="mt-3 text-2xl font-black text-white">Mode {t.label}</h3>
                      <p className="mt-1 text-sm text-slate-400">{t.tagline}</p>
                      <ul className="mt-4 space-y-1.5 text-sm text-slate-300">
                        {MODE_DETAILS[m].map((line) => (
                          <li key={line} className="flex items-center gap-2">
                            <span style={{ color: accent }}>◆</span> {line}
                          </li>
                        ))}
                      </ul>
                      {m === 'duo' && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {TEAM_PALETTE.slice(0, 6).map((team) => (
                            <span
                              key={team.id}
                              className="h-3 w-3 rounded-full"
                              style={{
                                backgroundColor: team.color,
                                boxShadow: `0 0 8px ${withAlpha(team.color, 0.6)}`,
                              }}
                              title={`Duo ${team.name}`}
                            />
                          ))}
                          <span className="ml-1 text-xs text-slate-500">
                            un joyau par duo
                          </span>
                        </div>
                      )}
                    </div>
                  </SpotlightCard>
                </button>
              );
            })}
          </div>
        </section>

        {/* Create / join */}
        <section className="mt-10 w-full">
          <h2 className="mb-3 text-center text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
            2 · Crée ou rejoins une room
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur">
              <h3 className="text-lg font-semibold text-white">Créer une room</h3>
              <p className="mt-1 text-sm text-slate-400">
                Tu seras l’admin : tu importes les musiques et lances le tournoi.
              </p>
              <div className="mt-5 space-y-3">
                <Input
                  placeholder="Ton pseudo"
                  value={nickname}
                  maxLength={24}
                  onChange={(e) => setNickname(e.target.value)}
                />
                <Input
                  placeholder="Nom du tournoi (optionnel)"
                  value={title}
                  maxLength={60}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <button
                  onClick={createRoom}
                  disabled={busy !== null}
                  className={cn(
                    'flex h-12 w-full items-center justify-center rounded-xl font-semibold text-white shadow-lg transition hover:brightness-110 disabled:opacity-70',
                    theme.badgeClass,
                  )}
                >
                  {busy === 'create' ? 'Création…' : `Créer une room ${theme.label} ${theme.emoji}`}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur">
              <h3 className="text-lg font-semibold text-white">Rejoindre une room</h3>
              <p className="mt-1 text-sm text-slate-400">
                Un ami t’a donné un code ? Le mode est celui de sa room.
              </p>
              <div className="mt-5 space-y-3">
                <Input
                  placeholder="Ton pseudo"
                  value={nickname}
                  maxLength={24}
                  onChange={(e) => setNickname(e.target.value)}
                />
                <Input
                  placeholder="Code (ex. Q7X2)"
                  value={code}
                  maxLength={8}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="uppercase tracking-widest"
                />
                <Button
                  className="w-full"
                  size="lg"
                  variant="secondary"
                  onClick={joinRoom}
                  loading={busy === 'join'}
                >
                  Rejoindre
                </Button>
              </div>
            </div>
          </div>
        </section>

        {error && (
          <p className="mt-6 rounded-xl border border-rose-800/50 bg-rose-950/40 px-4 py-2 text-sm text-rose-200">
            {error}
          </p>
        )}

        {/* Features */}
        <section className="mt-16 grid w-full gap-4 sm:grid-cols-3">
          {[
            {
              icon: '⚡',
              title: 'Toutes les tailles',
              body: '36 musiques ? Le tableau passe à 32 avec 4 duels de Mort Subite — zéro exemption injuste.',
            },
            {
              icon: '🙈',
              title: 'Suspense garanti',
              body: 'Votes et pochettes cachés jusqu’à la révélation, puis animation du gagnant.',
            },
            {
              icon: '🏆',
              title: 'Classement final',
              body: 'Podium et classement complet à la fin, sauvegarde des playlists pour rejouer.',
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-white/10 bg-slate-900/50 p-5 backdrop-blur"
            >
              <div className="text-2xl">{f.icon}</div>
              <h3 className="mt-2 font-semibold text-slate-100">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-400">{f.body}</p>
            </div>
          ))}
        </section>

        <a
          href="/history"
          className="mt-10 text-sm font-medium text-slate-400 underline-offset-4 transition hover:text-white hover:underline"
        >
          Voir l’historique des tournois →
        </a>
        <footer className="mt-8 text-xs text-slate-600">
          Next.js · Socket.IO · un moteur de bracket équitable.
        </footer>
      </div>
    </main>
  );
}
