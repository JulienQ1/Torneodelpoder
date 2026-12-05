import type { Server, Socket } from 'socket.io';
import type {
  Ack,
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from '@/shared/types/socket';
import { ImportService } from '@/features/import/server/importService';
import { ProviderError } from '@/features/import/server/provider';
import { archiveRoom } from '@/features/persistence/server/tournamentArchive';
import { checkAdminToken } from '@/features/persistence/server/adminAuth';
import {
  loadPlaylist,
  PlaylistError,
  savePlaylist,
} from '@/features/persistence/server/playlistStore';
import { RoomError, roomManager } from './roomManager';

type IO = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type IOSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

const importService = new ImportService();

/** Turn any thrown value into a safe user-facing message. */
function toMessage(err: unknown): string {
  if (err instanceof RoomError || err instanceof ProviderError || err instanceof PlaylistError) {
    return err.message;
  }
  if (err instanceof Error) {
    // Log the real error server-side; show a generic message to users.
    console.error('[socket] unexpected error:', err);
    return 'Une erreur est survenue. Réessaie.';
  }
  return 'Erreur inattendue.';
}

/** Run a handler, broadcast the room snapshot, and always answer the ack. */
async function guard<T>(
  io: IO,
  roomId: string | undefined,
  ack: (res: Ack<T>) => void,
  fn: () => Promise<T> | T,
  broadcast = true,
): Promise<void> {
  try {
    const data = await fn();
    if (broadcast && roomId) await emitState(io, roomId);
    ack({ ok: true, data });
  } catch (err) {
    ack({ ok: false, error: toMessage(err) });
  }
}

/**
 * Server-authoritative vote timers. Keyed by room, each entry remembers the
 * deadline it was scheduled for so repeated broadcasts (e.g. on every vote) do
 * NOT reset the countdown — only an actual change of deadline reschedules.
 */
const matchTimers = new Map<string, { deadline: number; handle: NodeJS.Timeout }>();

function clearRoomTimer(roomId: string): void {
  const existing = matchTimers.get(roomId);
  if (existing) {
    clearTimeout(existing.handle);
    matchTimers.delete(roomId);
  }
}

/** Reconcile the scheduled timer with the room's current deadline. */
function reconcileTimer(io: IO, roomId: string): void {
  const room = roomManager.getRoom(roomId);
  const deadline = room?.currentDeadline ?? null;
  const existing = matchTimers.get(roomId);

  if (!deadline) {
    clearRoomTimer(roomId);
    return;
  }
  if (existing && existing.deadline === deadline) return; // unchanged — keep it
  if (existing) clearTimeout(existing.handle);

  const handle = setTimeout(
    () => {
      matchTimers.delete(roomId);
      try {
        // Timer expiry reveals the result (voting closed); the admin then
        // advances at their own pace, preserving the reveal moment.
        roomManager.autoReveal(roomId);
        void emitState(io, roomId);
      } catch {
        /* room gone or no active match — nothing to do */
      }
    },
    Math.max(0, deadline - Date.now()),
  );
  matchTimers.set(roomId, { deadline, handle });
}

/**
 * Broadcast an authoritative snapshot to everyone in a room. Each socket gets
 * a snapshot tailored to its viewer (admins see hidden votes; participants
 * don't), so redaction happens server-side and can't be bypassed on the wire.
 */
export async function emitState(io: IO, roomId: string): Promise<void> {
  const room = roomManager.getRoom(roomId);
  if (!room) {
    clearRoomTimer(roomId);
    return;
  }
  const sockets = await io.in(roomId).fetchSockets();
  for (const s of sockets) {
    s.emit(
      'room:state',
      roomManager.snapshot(roomId, s.data.participantId, { siteAdmin: s.data.siteAdmin }),
    );
  }
  reconcileTimer(io, roomId);
}

export function registerRoomHandlers(io: IO, socket: IOSocket): void {
  const join = async (roomId: string, participantId: string) => {
    socket.data.roomId = roomId;
    socket.data.participantId = participantId;
    await socket.join(roomId);
  };

  socket.on('admin:auth', (payload, ack) =>
    guard(io, undefined, ack, async () => {
      const siteAdmin = checkAdminToken(payload?.token);
      socket.data.siteAdmin = siteAdmin;
      // Re-send this room's state so the unredacted view shows up right away.
      if (socket.data.roomId) await emitState(io, socket.data.roomId);
      return { siteAdmin };
    }, false),
  );

  socket.on('room:create', (payload, ack) =>
    guard(io, undefined, ack, async () => {
      const { room, participantId } = roomManager.createRoom(
        payload.nickname,
        payload.title,
        payload.mode,
      );
      await join(room.id, participantId);
      await emitState(io, room.id);
      return { roomId: room.id, participantId };
    }, false),
  );

  socket.on('room:join', (payload, ack) =>
    guard(io, undefined, ack, async () => {
      const { room, participantId } = roomManager.joinRoom(
        payload.code,
        payload.nickname,
      );
      await join(room.id, participantId);
      await emitState(io, room.id);
      return { roomId: room.id, participantId };
    }, false),
  );

  socket.on('room:resume', (payload, ack) =>
    guard(io, undefined, ack, async () => {
      roomManager.resume(payload.roomId, payload.participantId);
      await join(payload.roomId, payload.participantId);
      await emitState(io, payload.roomId);
      return { roomId: payload.roomId, participantId: payload.participantId };
    }, false),
  );

  socket.on('room:leave', (payload, ack) =>
    guard(io, undefined, ack, async () => {
      const pid = socket.data.participantId;
      if (pid) {
        const room = roomManager.leaveRoom(payload.roomId, pid);
        await socket.leave(payload.roomId);
        if (room) {
          await emitState(io, payload.roomId);
        } else {
          clearRoomTimer(payload.roomId);
          io.to(payload.roomId).emit('room:closed', { reason: 'L’admin a fermé la room.' });
        }
      }
      socket.data.roomId = undefined;
      socket.data.participantId = undefined;
    }),
  );

  // ---- Song management ----------------------------------------------------

  socket.on('songs:addManual', (payload, ack) =>
    guard(io, payload.roomId, ack, async () => {
      const song = await importService.importTrack(payload.url);
      const res = roomManager.addSongs(payload.roomId, actor(socket), [song]);
      return { added: res.added, duplicatesSkipped: res.duplicatesSkipped };
    }),
  );

  socket.on('songs:addPlaylist', (payload, ack) =>
    guard(io, payload.roomId, ack, async () => {
      const list = await importService.importPlaylist(payload.url);
      const res = roomManager.addSongs(payload.roomId, actor(socket), list);
      return { added: res.added, duplicatesSkipped: res.duplicatesSkipped };
    }),
  );

  socket.on('songs:addRaw', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      const song = { id: cryptoId(), ...payload.song };
      const res = roomManager.addSongs(payload.roomId, actor(socket), [song]);
      return { added: res.added, duplicatesSkipped: res.duplicatesSkipped };
    }),
  );

  socket.on('songs:remove', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      roomManager.removeSong(payload.roomId, actor(socket), payload.songId);
    }),
  );

  socket.on('songs:dedupe', (payload, ack) =>
    guard(io, payload.roomId, ack, () =>
      roomManager.dedupe(payload.roomId, actor(socket)),
    ),
  );

  socket.on('room:setVoteTimer', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      roomManager.setVoteTimer(payload.roomId, actor(socket), payload.seconds);
    }),
  );

  socket.on('playlist:save', (payload, ack) =>
    guard(io, undefined, ack, async () => {
      const songs = roomManager.playlistSongs(payload.roomId, actor(socket));
      return savePlaylist(songs, payload.name ?? '');
    }, false),
  );

  socket.on('playlist:load', (payload, ack) =>
    guard(io, payload.roomId, ack, async () => {
      const info = await loadPlaylist(payload.code);
      if (!info) throw new RoomError('Aucune playlist sauvegardée pour ce code.');
      const res = roomManager.addSongs(payload.roomId, actor(socket), info.songs);
      return { added: res.added, duplicatesSkipped: res.duplicatesSkipped };
    }),
  );

  socket.on('room:setMode', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      roomManager.setMode(payload.roomId, actor(socket), payload.mode);
    }),
  );

  socket.on('team:join', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      roomManager.joinTeam(payload.roomId, actor(socket), payload.teamId);
    }),
  );

  socket.on('team:autoPair', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      roomManager.autoPair(payload.roomId, actor(socket));
    }),
  );

  socket.on('room:setSettings', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      roomManager.setSettings(payload.roomId, actor(socket), payload.settings);
    }),
  );

  // ---- Tournament control -------------------------------------------------

  socket.on('tournament:start', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      roomManager.start(payload.roomId, actor(socket));
    }),
  );

  socket.on('tournament:reveal', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      roomManager.reveal(payload.roomId, actor(socket), payload.force ?? false);
    }),
  );

  socket.on('tournament:next', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      const { completed } = roomManager.next(payload.roomId, actor(socket));
      announceCompletion(io, payload.roomId, completed);
    }),
  );

  socket.on('tournament:goBack', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      roomManager.goBack(payload.roomId, actor(socket));
    }),
  );

  socket.on('tournament:resolveTie', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      const { completed } = roomManager.resolveTie(
        payload.roomId,
        actor(socket),
        payload.resolution,
      );
      announceCompletion(io, payload.roomId, completed);
    }),
  );

  // ---- Voting -------------------------------------------------------------

  socket.on('vote:cast', (payload, ack) =>
    guard(io, payload.roomId, ack, () => {
      const pid = socket.data.participantId;
      if (!pid) throw new RoomError('Tu n’es pas dans cette room.');
      roomManager.castVote(payload.roomId, pid, payload.side);
    }),
  );

  // ---- Disconnect ---------------------------------------------------------

  socket.on('disconnect', () => {
    const { roomId, participantId } = socket.data;
    if (roomId && participantId) {
      const room = roomManager.markDisconnected(roomId, participantId);
      if (room) void emitState(io, roomId);
    }
  });
}

function announceCompletion(
  io: IO,
  roomId: string,
  completed: { matchId: string; winnerId: string },
): void {
  io.to(roomId).emit('match:completed', completed);
  const room = roomManager.getRoom(roomId);
  if (room?.tournament?.status === 'completed' && room.tournament.championId) {
    io.to(roomId).emit('tournament:completed', {
      championId: room.tournament.championId,
    });
    // Fire-and-forget snapshot to Postgres (no-op when persistence is disabled).
    void archiveRoom(room);
  }
}

function actor(socket: IOSocket): string {
  const pid = socket.data.participantId;
  if (!pid) throw new RoomError('Tu ne fais partie d’aucune room.');
  return pid;
}

function cryptoId(): string {
  return Math.random().toString(36).slice(2, 12);
}
