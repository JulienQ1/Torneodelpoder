import type { GameMode } from '@/features/teams/domain/teams';

/**
 * Visual identity per game mode, so a room reads as Solo or Duo at a glance.
 * Solo keeps the house violet → pink; Duo moves to a cyan → emerald "team"
 * palette that doesn't collide with the gemstone team colours.
 */
export interface ModeTheme {
  label: string;
  tagline: string;
  emoji: string;
  /** Gradient stops for text/borders (GradientText, Aurora…). */
  gradient: string[];
  /** Tailwind gradient classes for badges and buttons. */
  badgeClass: string;
  /** rgba for SpotlightCard glows. */
  spotlight: `rgba(${number}, ${number}, ${number}, ${number})`;
}

export const MODE_THEMES: Record<GameMode, ModeTheme> = {
  solo: {
    label: 'Solo',
    tagline: 'Chacun sa voix. Un joueur, un vote.',
    emoji: '🎤',
    gradient: ['#a78bfa', '#ec4899', '#a78bfa'],
    badgeClass: 'bg-gradient-to-r from-brand-500 to-pink-500',
    spotlight: 'rgba(167, 139, 250, 0.22)',
  },
  duo: {
    label: 'Duo',
    tagline: 'Faites équipe à deux. Un duo, un bulletin partagé.',
    emoji: '🤝',
    gradient: ['#22d3ee', '#34d399', '#22d3ee'],
    badgeClass: 'bg-gradient-to-r from-cyan-500 to-emerald-500',
    spotlight: 'rgba(34, 211, 238, 0.22)',
  },
};

/** "#rrggbb" + alpha → "rgba(r, g, b, a)" for tinted backgrounds/borders. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
