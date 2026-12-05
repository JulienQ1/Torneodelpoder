/**
 * Integration tests against a real PostgreSQL database.
 *
 * Skipped unless TEST_DATABASE_URL points at a database whose schema has been
 * pushed (`DATABASE_URL=$TEST_DATABASE_URL npx prisma db push`). CI has no
 * database, so these run locally / on demand. THE TABLES ARE WIPED between
 * tests — never point this at a database you care about.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Song } from '@/shared/types/song';
import { RoomManager } from '@/features/rooms/server/roomManager';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('persistence (real PostgreSQL)', () => {
  // Imported lazily so DATABASE_URL is set before the Prisma client is created.
  let mod: typeof import('./tournamentArchive');
  let store: typeof import('./playlistStore');
  let prisma: NonNullable<ReturnType<typeof import('./prisma')['getPrisma']>>;

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    mod = await import('./tournamentArchive');
    store = await import('./playlistStore');
    prisma = (await import('./prisma')).getPrisma()!;
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE "Vote","Match","Round","Tournament","TournamentSong","Participant","Room","SavedPlaylist","Song" CASCADE',
    );
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  function songs(prefix: string, n: number): Song[] {
    return Array.from({ length: n }, (_, i) => ({
      id: `${prefix}${i}`,
      title: `${prefix} song ${i}`,
      artist: `Artist ${i}`,
      source: 'youtube' as const,
      sourceId: `${prefix}-yt${i}`,
      thumbnail: '',
      duration: 120,
      url: '',
    }));
  }

  /** Play a whole tournament (side A always wins) and return the finished room. */
  function finished(mgr: RoomManager, prefix: string, n: number) {
    const { room, participantId: admin } = mgr.createRoom(prefix, 'Test');
    mgr.addSongs(room.id, admin, songs(prefix, n));
    mgr.start(room.id, admin);
    while (mgr.getRoom(room.id)!.phase === 'in-progress') {
      mgr.castVote(room.id, admin, 'A');
      mgr.reveal(room.id, admin);
      mgr.next(room.id, admin);
    }
    return mgr.getRoom(room.id)!;
  }

  it('archives finished tournaments and lists them with their champion', async () => {
    const mgr = new RoomManager();
    const r1 = finished(mgr, 'a', 6); // with Sudden Death
    const r2 = finished(mgr, 'b', 4);

    expect(await mod.archiveRoom(r1)).toEqual({ persisted: true, roomId: r1.id });
    expect(await mod.archiveRoom(r2)).toEqual({ persisted: true, roomId: r2.id });

    const list = await mod.listArchivedTournaments();
    expect(list.map((t) => t.roomId).sort()).toEqual([r1.id, r2.id].sort());
    const one = list.find((t) => t.roomId === r1.id)!;
    expect(one.entrantCount).toBe(6);
    expect(one.suddenDeathMatches).toBe(2);
    expect(one.champion?.title).toBe(r1.tournament!.songs[r1.tournament!.championId!]!.title);
    expect(await prisma.match.count()).toBe(5 + 3); // n-1 matches each
  });

  it('deletes one tournament and everything that hangs off it', async () => {
    const mgr = new RoomManager();
    const r1 = finished(mgr, 'a', 6);
    const r2 = finished(mgr, 'b', 4);
    await mod.archiveRoom(r1);
    await mod.archiveRoom(r2);

    expect(await mod.deleteArchivedTournament(r1.id)).toBe(true);

    const list = await mod.listArchivedTournaments();
    expect(list.map((t) => t.roomId)).toEqual([r2.id]);
    // r1's tournament, rounds, matches and roster are gone; r2's remain.
    expect(await prisma.tournament.count()).toBe(1);
    expect(await prisma.match.count()).toBe(3);
    expect(await prisma.tournamentSong.count({ where: { roomId: r1.id } })).toBe(0);
    expect(await prisma.round.count({ where: { tournament: { roomId: r1.id } } })).toBe(0);
    // The shared Song catalogue is kept.
    expect(await prisma.song.count()).toBe(10);

    expect(await mod.deleteArchivedTournament('does-not-exist')).toBe(false);
  });

  it('deletes all tournaments', async () => {
    const mgr = new RoomManager();
    await mod.archiveRoom(finished(mgr, 'a', 4));
    await mod.archiveRoom(finished(mgr, 'b', 3));

    expect(await mod.deleteAllArchivedTournaments()).toBe(2);
    expect(await mod.listArchivedTournaments()).toEqual([]);
    expect(await prisma.room.count()).toBe(0);
    expect(await prisma.match.count()).toBe(0);
    expect(await prisma.tournamentSong.count()).toBe(0);
  });

  it('does not delete saved playlists when history is wiped', async () => {
    const mgr = new RoomManager();
    await mod.archiveRoom(finished(mgr, 'a', 4));
    const { code } = await store.savePlaylist(songs('p', 3), 'Keep me');

    await mod.deleteAllArchivedTournaments();
    const kept = await store.loadPlaylist(code);
    expect(kept?.name).toBe('Keep me');
    expect(kept?.songs).toHaveLength(3);
  });
});
