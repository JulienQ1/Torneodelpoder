import { describe, expect, it } from 'vitest';
import { roundLabel } from './roundLabel';

describe('roundLabel', () => {
  it.each([
    ['Final', 'Finale'],
    ['Semifinals', 'Demi-finales'],
    ['Quarterfinals', 'Quarts de finale'],
    ['Round of 16', 'Huitièmes de finale'],
    ['Round of 32', 'Seizièmes de finale'],
    ['Round of 64', '32es de finale'],
    ['Sudden Death', 'Mort Subite'],
  ])('%s → %s', (name, expected) => {
    expect(roundLabel(name)).toBe(expected);
  });

  it('uses the Sudden Death flag', () => {
    expect(roundLabel('Whatever', true)).toBe('Mort Subite');
  });
});
