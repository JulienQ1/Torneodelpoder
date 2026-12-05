/**
 * Duo mode: players pair up, and each pair shares a single ballot per match.
 *
 * Pure and framework-free — used by the RoomManager on the server and by the
 * lobby/match UI on the client, so both agree on names, colours and capacity.
 */

export type GameMode = 'solo' | 'duo';

/** Players per team. "Duo" = pairs; kept as a constant so trios are a one-line change. */
export const TEAM_SIZE = 2;

export interface TeamDefinition {
  id: string;
  /** Display name (a gemstone — fits the "Torneo del Poder" trophy theme). */
  name: string;
  /** Hex colour used for badges, borders and glows. */
  color: string;
  emoji: string;
}

/**
 * Fixed team palette. Colours are chosen to stay distinct from each other and
 * from the match sides (violet = song A, pink = song B), and to read well on
 * the slate-950 background.
 */
export const TEAM_PALETTE: readonly TeamDefinition[] = [
  { id: 'rubis', name: 'Rubis', color: '#f43f5e', emoji: '🔴' },
  { id: 'saphir', name: 'Saphir', color: '#3b82f6', emoji: '🔵' },
  { id: 'emeraude', name: 'Émeraude', color: '#10b981', emoji: '🟢' },
  { id: 'topaze', name: 'Topaze', color: '#f59e0b', emoji: '🟡' },
  { id: 'turquoise', name: 'Turquoise', color: '#06b6d4', emoji: '🩵' },
  { id: 'amethyste', name: 'Améthyste', color: '#d946ef', emoji: '🟣' },
  { id: 'jade', name: 'Jade', color: '#84cc16', emoji: '💚' },
  { id: 'ambre', name: 'Ambre', color: '#f97316', emoji: '🟠' },
];

/** Most players a duo room can seat (every palette team full). */
export const MAX_DUO_PLAYERS = TEAM_PALETTE.length * TEAM_SIZE;

export function teamById(id: string | null | undefined): TeamDefinition | null {
  if (!id) return null;
  return TEAM_PALETTE.find((t) => t.id === id) ?? null;
}

/** Minimal participant shape the team helpers need. */
export interface TeamMember {
  id: string;
  teamId: string | null;
  connected: boolean;
}

/** Member ids per team id (only teams that have at least one member). */
export function membersByTeam(members: readonly TeamMember[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const m of members) {
    if (!m.teamId) continue;
    const list = map.get(m.teamId) ?? [];
    list.push(m.id);
    map.set(m.teamId, list);
  }
  return map;
}

/** True when `teamId` exists and has a free seat. */
export function hasFreeSeat(members: readonly TeamMember[], teamId: string): boolean {
  if (!teamById(teamId)) return false;
  return (membersByTeam(members).get(teamId)?.length ?? 0) < TEAM_SIZE;
}

/** Teams with at least one connected member — the teams that cast a ballot. */
export function activeTeamIds(members: readonly TeamMember[]): string[] {
  const ids = new Set<string>();
  for (const m of members) if (m.connected && m.teamId) ids.add(m.teamId);
  // Keep palette order so the UI is stable.
  return TEAM_PALETTE.map((t) => t.id).filter((id) => ids.has(id));
}

/**
 * Seat every unassigned, connected player. Half-filled teams are completed
 * first (so a waiting partner gets paired before a new duo is opened), then
 * empty teams in palette order. Returns a new participantId → teamId map
 * covering only the players it seated; players who don't fit stay unassigned.
 */
export function autoAssignTeams(members: readonly TeamMember[]): Map<string, string> {
  const counts = new Map<string, number>(
    TEAM_PALETTE.map((t) => [t.id, 0] as [string, number]),
  );
  for (const m of members) {
    if (m.teamId && counts.has(m.teamId)) {
      counts.set(m.teamId, (counts.get(m.teamId) ?? 0) + 1);
    }
  }

  const assigned = new Map<string, string>();
  for (const m of members) {
    if (m.teamId || !m.connected) continue;
    const halfFull = TEAM_PALETTE.find((t) => (counts.get(t.id) ?? 0) === TEAM_SIZE - 1);
    const empty = TEAM_PALETTE.find((t) => (counts.get(t.id) ?? 0) === 0);
    const target = halfFull ?? empty;
    if (!target) break; // every team is full
    assigned.set(m.id, target.id);
    counts.set(target.id, (counts.get(target.id) ?? 0) + 1);
  }
  return assigned;
}
