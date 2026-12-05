import { describe, expect, it } from 'vitest';
import {
  activeTeamIds,
  autoAssignTeams,
  hasFreeSeat,
  MAX_DUO_PLAYERS,
  membersByTeam,
  TEAM_PALETTE,
  TEAM_SIZE,
  teamById,
  type TeamMember,
} from './teams';

const m = (id: string, teamId: string | null = null, connected = true): TeamMember => ({
  id,
  teamId,
  connected,
});

describe('team palette', () => {
  it('has unique ids and colours', () => {
    expect(new Set(TEAM_PALETTE.map((t) => t.id)).size).toBe(TEAM_PALETTE.length);
    expect(new Set(TEAM_PALETTE.map((t) => t.color)).size).toBe(TEAM_PALETTE.length);
  });

  it('looks teams up by id', () => {
    expect(teamById('rubis')?.name).toBe('Rubis');
    expect(teamById('nope')).toBeNull();
    expect(teamById(null)).toBeNull();
  });

  it('seats palette × team size players', () => {
    expect(MAX_DUO_PLAYERS).toBe(TEAM_PALETTE.length * TEAM_SIZE);
  });
});

describe('membersByTeam / hasFreeSeat', () => {
  it('groups members and respects capacity', () => {
    const members = [m('a', 'rubis'), m('b', 'rubis'), m('c', 'saphir'), m('d')];
    expect(membersByTeam(members).get('rubis')).toEqual(['a', 'b']);
    expect(hasFreeSeat(members, 'rubis')).toBe(false); // full duo
    expect(hasFreeSeat(members, 'saphir')).toBe(true);
    expect(hasFreeSeat(members, 'emeraude')).toBe(true);
    expect(hasFreeSeat(members, 'unknown')).toBe(false);
  });
});

describe('activeTeamIds', () => {
  it('lists teams with a connected member, in palette order', () => {
    const members = [m('a', 'saphir'), m('b', 'rubis', false), m('c', 'rubis'), m('d', 'jade', false)];
    expect(activeTeamIds(members)).toEqual(['rubis', 'saphir']); // jade has nobody online
  });
});

describe('autoAssignTeams', () => {
  it('pairs unassigned players two by two', () => {
    const result = autoAssignTeams([m('a'), m('b'), m('c'), m('d')]);
    expect(result.get('a')).toBe(result.get('b'));
    expect(result.get('c')).toBe(result.get('d'));
    expect(result.get('a')).not.toBe(result.get('c'));
  });

  it('completes a half-filled duo before opening a new one', () => {
    const result = autoAssignTeams([m('a', 'topaze'), m('b'), m('c')]);
    expect(result.get('b')).toBe('topaze');
    expect(result.get('c')).not.toBe('topaze');
  });

  it('leaves assigned and offline players alone', () => {
    const result = autoAssignTeams([m('a', 'rubis'), m('b', null, false), m('c')]);
    expect(result.has('a')).toBe(false);
    expect(result.has('b')).toBe(false);
    expect(result.get('c')).toBe('rubis'); // joins the half-filled duo
  });

  it('gives an odd player out a duo of their own', () => {
    const result = autoAssignTeams([m('a'), m('b'), m('c')]);
    expect(result.size).toBe(3);
    const teams = [...result.values()];
    expect(new Set(teams).size).toBe(2);
  });

  it('stops when every team is full', () => {
    const players = Array.from({ length: MAX_DUO_PLAYERS + 3 }, (_, i) => m(`p${i}`));
    const result = autoAssignTeams(players);
    expect(result.size).toBe(MAX_DUO_PLAYERS);
  });
});
