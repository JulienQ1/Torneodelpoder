'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { RoomSnapshot } from '@/shared/types/room';
import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib/cn';
import { MODE_THEMES } from '@/features/teams/client/modeTheme';

export function RoomHeader({
  snapshot,
  connected,
  onLeave,
}: {
  snapshot: RoomSnapshot;
  connected: boolean;
  onLeave: () => void;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  function inviteUrl(): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/?join=${snapshot.code}`;
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(snapshot.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl());
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  const theme = MODE_THEMES[snapshot.mode];

  return (
    <header className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/50 px-4 py-3 backdrop-blur">
      <button
        onClick={() => router.push('/')}
        className="text-base font-black tracking-tight transition hover:opacity-80"
        title="Retour à l’accueil"
      >
        <span
          className="bg-clip-text text-transparent"
          style={{ backgroundImage: `linear-gradient(90deg, ${theme.gradient.join(', ')})` }}
        >
          Torneo del Poder
        </span>
      </button>

      <span
        className={cn('rounded-full px-2.5 py-1 text-xs font-bold text-white shadow', theme.badgeClass)}
        title={theme.tagline}
      >
        {theme.emoji} {theme.label}
      </span>

      <button
        onClick={copyCode}
        className="group flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-1.5 transition hover:border-white/20"
        title="Copier le code de la room"
      >
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Code</span>
        <span className="font-mono text-lg font-bold tracking-widest text-white">{snapshot.code}</span>
        <span className="text-xs text-slate-500 group-hover:text-slate-300">
          {copied ? 'Copié !' : 'Copier'}
        </span>
      </button>

      <Button size="sm" variant="secondary" onClick={copyInviteLink}>
        {linkCopied ? '✓ Lien copié' : '🔗 Lien d’invitation'}
      </Button>

      <div className="ml-auto flex items-center gap-3">
        <span
          className={cn(
            'flex items-center gap-1.5 text-xs font-medium',
            connected ? 'text-emerald-300' : 'text-amber-300',
          )}
        >
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              connected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'animate-pulse bg-amber-400',
            )}
          />
          {connected ? 'En direct' : 'Reconnexion…'}
        </span>
        <Button size="sm" variant="ghost" onClick={onLeave}>
          Quitter
        </Button>
      </div>
    </header>
  );
}
