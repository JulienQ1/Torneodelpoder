'use client';

import { useState } from 'react';
import type { RoomSnapshot } from '@/shared/types/room';
import type { RoomController } from '../useRoomSocket';
import { Button, Card } from '@/shared/components/ui';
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
      setTimerError('Enter a whole number of seconds between 5 and 600.');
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

  return (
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
            <h2 className="mb-4 text-lg font-semibold">Build your playlist</h2>
            <SongImporter
              onAddManual={actions.addManual}
              onAddPlaylist={actions.addPlaylist}
            />
          </Card>
        ) : (
          <Card className="p-5 text-sm text-slate-400">
            Waiting for the admin to add songs and start the tournament. Sit
            tight — you’ll vote live once it begins.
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
        <ParticipantList
          participants={snapshot.participants}
          adminId={snapshot.adminId}
          meId={controller.participantId}
        />

        <SuddenDeathPreview songCount={snapshot.songs.length} />

        {isAdmin && (
          <Card className="space-y-2 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Mode de jeu
            </p>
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
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Suspense &amp; affichage
            </p>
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
              label="Bracket visible par tous"
              hint="Sinon, seul l'admin voit l'arbre du tournoi."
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
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">
                Vote timer
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { label: 'Off', value: null },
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
                          ? 'rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white'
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
                  placeholder="Custom"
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
                  Set
                </button>
                {isCustomTimer && (
                  <span className="text-xs text-brand-300">
                    Current: {snapshot.voteDurationSeconds}s
                  </span>
                )}
              </div>
              {timerError && <p className="mt-1.5 text-xs text-rose-300">{timerError}</p>}

              <p className="mt-1.5 text-xs text-slate-500">
                When set, each match auto-advances when the timer runs out (5–600s).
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
                Remove duplicates
              </Button>
            </div>
            <Button
              className="w-full"
              size="lg"
              onClick={start}
              loading={starting}
              disabled={snapshot.songs.length < 2}
            >
              Start tournament
            </Button>
            {snapshot.songs.length < 2 && (
              <p className="text-xs text-slate-500">Add at least 2 songs to start.</p>
            )}
            {error && <p className="text-sm text-rose-300">{error}</p>}
          </Card>
        )}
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
