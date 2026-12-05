/**
 * French display names for rounds. The engine names rounds in English
 * ("Round of 16", "Semifinals"…) — those strings are also persisted in the
 * history archive, so we translate at display time instead of changing them.
 */
export function roundLabel(name: string | undefined, isSuddenDeath = false): string {
  if (isSuddenDeath || name === 'Sudden Death') return 'Mort Subite';
  switch (name) {
    case 'Final':
      return 'Finale';
    case 'Semifinals':
      return 'Demi-finales';
    case 'Quarterfinals':
      return 'Quarts de finale';
  }
  const m = name?.match(/^Round of (\d+)$/);
  if (m) {
    const n = Number(m[1]);
    if (n === 16) return 'Huitièmes de finale';
    if (n === 32) return 'Seizièmes de finale';
    return `${n / 2}es de finale`;
  }
  return name ?? '';
}
