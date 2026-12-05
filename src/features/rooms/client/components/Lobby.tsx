'use client';

import { useState } from 'react';
import type { RoomSnapshot } from '@/shared/types/room';
import type { RoomController } from '../useRoomSocket';
import { Button, Card, SectionLabel } from '@/shared/components/ui';
import GradientText from '@/shared/components/reactbits/TextAnimations/GradientText';
import { cn } from '@/shared/lib/cn';
import { SongImporter } from './SongImporter';
import { PlaylistTools } from './PlaylistTools';
import { SongList } from './SongList';
import { ParticipantList } from './ParticipantList';
import { SuddenDeathPreview } from './SuddenDeathPreview';
import { DuoPanel } from '@/features/teams/client/DuoPanel';
import { MODE_THEMES } from '@/features/teams/client/modeTheme';
import type { GameMode } from '@/features/teams/domain/teams';

export function Lobby({
  snapshot,
  controller,
  isAdmin,
}: {
  snapshot: RoomSnapshot;
  controller: RoomController;
  isAdmin: boolean;
}) {
  const { actions } = controller;
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customValue, setCustomValue] = useState('');
  const [timerError, setTimerError] = useState<string | null>(null);

  const PRESETS = [15, 30, 60];
  const isCustomTimer =
    snapshot.voteDurationSeconds !== null &&
    !PRESETS.includes(snapshot.voteDurationSeconds);

  async function applyCustomTimer() {
    const n = Number(customValue);
    if (!Number.isInteger(n) || n < 5 || n > 600) {
      setTimerError('Entre un nombre entier de secondes entre 5 et 600.');
      return;
    }
    setTimerError(null);
    try {
      await actions.setVoteTimer(n);
      setCustomValue('');
    } catch (e) {
      setTimerError((e as Error).message);
    }
  }

  async function start() {
    setStarting(true);
    setError(null);
    try {
      await actions.start();
    } catch (e) {
      setError((e as Error).message);
      setStarting(false);
    }
  }

  const theme = MODE_THEMES[snapshot.mode];
  const online = snapshot.participants.filter((p) => p.connected).length;

  return (
    <div className="space-y-6">
      {/* Lobby hero */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel>Salle d’attente</SectionLabel>
          <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">
            <GradientText colors={theme.gradient} animationSpeed={6} className="!mx-0">
              <span className="font-black">
                {isAdmin ? 'Prépare ton tournoi' : 'Le tournoi va bientôt commencer'}
              </span>
            </GradientText>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {online} joueur{online > 1 ? 's' : ''} en ligne · {snapshot.songs.length} musique
            {snapshot.songs.length > 1 ? 's' : ''} · invite tes amis avec le code{' '}
            <span className="font-mono font-bold tracking-widest text-slate-200">
              {snapshot.code}
            </span>
          </p>
        </div>
      </div>

    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-6">
        {snapshot.mode === 'duo' && (
          <DuoPanel
            participants={snapshot.participants}
            meId={controller.participantId}
            isAdmin={isAdmin}
            onJoin={actions.joinTeam}
            onAutoPair={actions.autoPair}
          />
        )}

        {isAdmin ? (
          <Card className="p-5">
            <SectionLabel className="mb-3">Construis ta playlist</SectionLabel>
            <SongImporter
              onAddManual={actions.addManual}
              onAddPlaylist={actions.addPlaylist}
            />
          </Card>
        ) : (
          <Card className="flex items-center gap-4 p-5">
            <span className="text-3xl">🎧</span>
            <p className="text-sm text-slate-300">
              L’admin ajoute les musiques et lancera le tournoi. Reste ici : tu voteras en
              direct dès le premier duel.
            </p>
          </Card>
        )}

        {isAdmin && (
          <PlaylistTools
            songCount={snapshot.songs.length}
            onSave={actions.savePlaylist}
            onLoad={actions.loadPlaylist}
          />
        )}

        <SongList
          songs={snapshot.songs}
          canEdit={isAdmin}
          onRemove={(id) => actions.removeSong(id).catch(() => undefined)}
        />
      </div>

      <div className="space-y-6">
        {isAdmin && (
          <Card className="space-y-3 p-4">
            <SectionLabel>Lancement</SectionLabel>
            <button
              onClick={start}
              disabled={starting || snapshot.songs.length < 2}
              className={cn(
                'flex h-12 w-full items-center justify-center gap-2 rounded-xl text-base font-bold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50',
                theme.badgeClass,
              )}
            >
              {starting ? 'Lancement…' : `Lancer le tournoi ${theme.emoji}`}
            </button>
            {snapshot.songs.length < 2 && (
              <p className="text-xs text-slate-500">Ajoute au moins 2 musiques pour lancer.</p>
            )}
            {error && <p className="text-sm text-rose-300">{error}</p>}
          </Card>
        )}

        <ParticipantList
          participants={snapshot.participants}
          adminId={snapshot.adminId}
          meId={controller.participantId}
        />

        <SuddenDeathPreview songCount={snapshot.songs.length} />

        {isAdmin && (
          <Card className="space-y-2 p-4">
            <SectionLabel>Mode de jeu</SectionLabel>
            <div className="grid grid-cols-2 gap-1.5">
              {(['solo', 'duo'] as GameMode[]).map((m) => {
                const theme = MODE_THEMES[m];
                const active = snapshot.mode === m;
                return (
                  <button
                    key={m}
                    onClick={() => actions.setMode(m).catch(() => undefined)}
                    className={
                      'rounded-lg px-3 py-2 text-sm font-semibold transition ' +
                      (active
                        ? `${theme.badgeClass} text-white shadow-lg`
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700')
                    }
                  >
                    {theme.emoji} {theme.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500">{MODE_THEMES[snapshot.mode].tagline}</p>
          </Card>
        )}

        {isAdmin && (
          <Card className="space-y-3 p-4">
            <SectionLabel>Suspense &amp; affichage</SectionLabel>
            <SettingToggle
              label="Cacher les votes"
              hint="Les participants ne voient pas le score avant la révélation."
              value={snapshot.settings.hideVotes}
              onChange={(v) => actions.setSettings({ hideVotes: v }).catch(() => undefined)}
            />
            <SettingToggle
              label="Cacher les miniatures"
              hint="Pochettes floutées côté participant (clic pour révéler)."
              value={snapshot.settings.hideMedia}
              onChange={(v) => actions.setSettings({ hideMedia: v }).catch(() => undefined)}
            />
            <SettingToggle
              label="Tableau visible par tous"
              hint="Sinon, seul l’admin voit l’arbre du tournoi."
              value={snapshot.settings.bracketVisibleToAll}
              onChange={(v) =>
                actions.setSettings({ bracketVisibleToAll: v }).catch(() => undefined)
              }
            />
          </Card>
        )}

        {isAdmin && (
          <Card className="space-y-3 p-4">
            <div>
              <SectionLabel className="mb-2">Minuteur de vote</SectionLabel>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { label: 'Aucun', value: null },
                    { label: '15s', value: 15 },
                    { label: '30s', value: 30 },
                    { label: '60s', value: 60 },
                  ] as const
                ).map((opt) => {
                  const active = snapshot.voteDurationSeconds === opt.value;
                  return (
                    <button
                      key={opt.label}
                      onClick={() => actions.setVoteTimer(opt.value).catch(() => undefined)}
                      className={
                        active
                          ? `rounded-lg px-3 py-1.5 text-sm font-medium text-white ${theme.badgeClass}`
                          : 'rounded-lg bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700'
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 flex items-center gap-2">
                <input
                  type="number"
                  min={5}
                  max={600}
                  inputMode="numeric"
                  placeholder="Perso"
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyCustomTimer();
                  }}
                  className={
                    'h-9 w-24 rounded-lg border bg-slate-900/70 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 ' +
                    (isCustomTimer ? 'border-brand-500' : 'border-slate-700 focus:border-brand-500')
                  }
                />
                <span className="text-sm text-slate-500">sec</span>
                <button
                  onClick={applyCustomTimer}
                  className="h-9 rounded-lg bg-slate-800 px-3 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
                >
                  OK
                </button>
                {isCustomTimer && (
                  <span className="text-xs text-brand-300">
                    Actuel : {snapshot.voteDurationSeconds}s
                  </span>
                )}
              </div>
              {timerError && <p className="mt-1.5 text-xs text-rose-300">{timerError}</p>}

              <p className="mt-1.5 text-xs text-slate-500">
                À la fin du temps, les votes sont révélés automatiquement (5 à 600 s).
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  actions
                    .dedupe()
                    .catch(() => undefined)
                }
              >
                Retirer les doublons
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
    </div>
  );
}

function SettingToggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm text-slate-200">{label}</p>
        <p className="text-xs text-slate-500">{hint}</p>
      </div>
      <button
        role="switch"
        aria-checked={value}
        aria-label={label}
        onClick={() => onChange(!value)}
        className={
          'relative h-6 w-11 flex-none rounded-full transition ' +
          (value ? 'bg-brand-600' : 'bg-slate-700')
        }
      >
        <span
          className={
            'absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ' +
            (value ? 'left-[22px]' : 'left-0.5')
          }
        />
      </button>
    </div>
  );
}
