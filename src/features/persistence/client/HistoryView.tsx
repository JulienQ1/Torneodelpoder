'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ArchivedSummary } from '@/features/persistence/server/tournamentArchive';
import { Button, Card, Input, SectionLabel } from '@/shared/components/ui';
import GradientText from '@/shared/components/reactbits/TextAnimations/GradientText';
import { MODE_THEMES } from '@/features/teams/client/modeTheme';

const TOKEN_KEY = 'torneo.adminToken';

function loadToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function saveToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable — admin mode just won't persist */
  }
}

/**
 * Tournament history, with a site-admin mode (unlocked by ADMIN_TOKEN) that
 * can delete one tournament or wipe the whole history.
 */
export function HistoryView({
  tournaments,
  enabled,
  adminAvailable,
}: {
  tournaments: ArchivedSummary[];
  enabled: boolean;
  adminAvailable: boolean;
}) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setToken(loadToken()), []);

  const isAdmin = adminAvailable && Boolean(token);

  async function unlock() {
    setBusy('login');
    setError(null);
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { authorization: `Bearer ${keyInput.trim()}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Clé admin invalide.');
      }
      saveToken(keyInput.trim());
      setToken(keyInput.trim());
      setShowLogin(false);
      setKeyInput('');
    } catch (e) {
      setError((e as Error).message === 'Invalid admin key.' ? 'Clé admin invalide.' : (e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function lock() {
    saveToken(null);
    setToken(null);
  }

  async function remove(path: string, busyKey: string, confirmText: string) {
    if (!window.confirm(confirmText)) return;
    setBusy(busyKey);
    setError(null);
    try {
      const res = await fetch(path, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        lock();
        throw new Error('Clé admin refusée — reconnecte-toi.');
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'La suppression a échoué.');
      }
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel>Archives</SectionLabel>
          <h1 className="mt-1 text-3xl sm:text-4xl">
            <GradientText colors={MODE_THEMES.solo.gradient} animationSpeed={6} className="!mx-0">
              <span className="font-black">Historique des tournois</span>
            </GradientText>
          </h1>
          <p className="mt-1 text-sm text-slate-400">Les champions des tournois passés.</p>
        </div>
        <div className="flex items-center gap-2">
          {adminAvailable && !isAdmin && (
            <Button size="sm" variant="ghost" onClick={() => setShowLogin((v) => !v)}>
              🔒 Admin
            </Button>
          )}
          <Link href="/" className="text-sm font-medium text-slate-300 hover:text-white">
            ← Accueil
          </Link>
        </div>
      </div>

      {showLogin && !isAdmin && (
        <Card className="mb-6 space-y-3 p-4">
          <SectionLabel>Accès administrateur</SectionLabel>
          <div className="flex gap-2">
            <Input
              type="password"
              placeholder="Clé admin (ADMIN_TOKEN)"
              value={keyInput}
              autoComplete="current-password"
              onChange={(e) => setKeyInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') unlock();
              }}
            />
            <Button className="flex-none" onClick={unlock} loading={busy === 'login'}>
              Déverrouiller
            </Button>
          </div>
        </Card>
      )}

      {isAdmin && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border-rose-500/30 bg-rose-950/20 p-4">
          <p className="text-sm text-rose-100">
            🛠️ Mode admin actif — tu peux supprimer des tournois de l’historique.
          </p>
          <div className="flex gap-2">
            {tournaments.length > 0 && (
              <Button
                size="sm"
                variant="danger"
                loading={busy === 'all'}
                onClick={() =>
                  remove(
                    '/api/history',
                    'all',
                    `Supprimer définitivement les ${tournaments.length} tournoi(s) de l’historique ? Les playlists sauvegardées sont conservées.`,
                  )
                }
              >
                Tout supprimer
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={lock}>
              Verrouiller
            </Button>
          </div>
        </Card>
      )}

      {error && (
        <p className="mb-4 rounded-xl border border-rose-800/50 bg-rose-950/40 px-4 py-2 text-sm text-rose-200">
          {error}
        </p>
      )}

      {!enabled ? (
        <Card className="p-8 text-center">
          <p className="text-slate-300">L’historique n’est pas activé.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Configure <code className="rounded bg-slate-800 px-1.5 py-0.5">DATABASE_URL</code> pour
            enregistrer les tournois terminés. Le jeu en direct fonctionne sans.
          </p>
        </Card>
      ) : tournaments.length === 0 ? (
        <Card className="p-8 text-center text-slate-400">
          Aucun tournoi terminé pour l’instant. Lances-en un, il apparaîtra ici.
        </Card>
      ) : (
        <ul className="space-y-3">
          {tournaments.map((t) => (
            <li key={t.roomId}>
              <Card className="flex items-center gap-4 p-4">
                {t.champion?.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={t.champion.thumbnail}
                    alt=""
                    className="h-14 w-24 flex-none rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-24 flex-none items-center justify-center rounded-lg bg-slate-800 text-xl">
                    🏆
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-100">{t.title}</p>
                  <p className="truncate text-sm text-slate-200">
                    🏆 {t.champion ? t.champion.title : 'Inconnu'}
                    {t.champion?.artist && (
                      <span className="text-slate-500"> — {t.champion.artist}</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {t.entrantCount} musiques · tableau de {t.bracketSize}
                    {t.suddenDeathMatches > 0 && ` · ${t.suddenDeathMatches} Mort Subite`}
                    {t.finishedAt && ` · ${new Date(t.finishedAt).toLocaleDateString('fr-FR')}`}
                  </p>
                </div>
                {isAdmin && (
                  <Button
                    size="sm"
                    variant="danger"
                    className="flex-none"
                    loading={busy === t.roomId}
                    onClick={() =>
                      remove(
                        `/api/history/${encodeURIComponent(t.roomId)}`,
                        t.roomId,
                        `Supprimer « ${t.title} » (champion : ${t.champion?.title ?? '?'}) de l’historique ?`,
                      )
                    }
                  >
                    🗑 Supprimer
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
