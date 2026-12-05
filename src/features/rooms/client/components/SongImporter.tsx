'use client';

import { useState } from 'react';
import { Button, Input } from '@/shared/components/ui';
import type { ImportResult } from '@/shared/types/socket';

interface Props {
  onAddManual: (url: string) => Promise<ImportResult>;
  onAddPlaylist: (url: string) => Promise<ImportResult>;
}

/** Admin control for importing songs from a link or a full playlist. */
export function SongImporter({ onAddManual, onAddPlaylist }: Props) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(fn: (u: string) => Promise<ImportResult>) {
    const value = url.trim();
    if (!value) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fn(value);
      const dupText =
        res.duplicatesSkipped > 0 ? ` (${res.duplicatesSkipped} doublon${res.duplicatesSkipped > 1 ? 's' : ''} ignoré${res.duplicatesSkipped > 1 ? 's' : ''})` : '';
      setMessage({
        ok: true,
        text:
          res.added.length > 0
            ? `${res.added.length} musique${res.added.length > 1 ? 's' : ''} ajoutée${res.added.length > 1 ? 's' : ''}${dupText}.`
            : `Rien de nouveau à ajouter${dupText}.`,
      });
      setUrl('');
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <Input
        placeholder="Colle un lien YouTube ou Spotify…"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') run(onAddManual);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => run(onAddManual)} loading={busy}>
          Ajouter le titre
        </Button>
        <Button size="sm" variant="secondary" onClick={() => run(onAddPlaylist)} loading={busy}>
          Importer la playlist
        </Button>
      </div>
      {message && (
        <p className={message.ok ? 'text-sm text-emerald-300' : 'text-sm text-rose-300'}>
          {message.text}
        </p>
      )}
      <p className="text-xs text-slate-500">
        Titres seuls et playlists YouTube : sans configuration. Les playlists Spotify
        (et l’import YouTube 100 % fiable) utilisent les clés API si elles sont configurées.
      </p>
    </div>
  );
}
