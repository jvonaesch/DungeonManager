import type { AbilityScores } from '../../types/statSheet';

/** Standard D&D ability modifier: floor((score - 10) / 2). See docs/data/Stat Sheet Format.md */
export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatModifier(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

export const ABILITY_ORDER: (keyof AbilityScores)[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
