import type { HitPoints } from '../../types/statSheet';
import { applyDamage, applyHealing } from './turnOrder';

/**
 * Damage and heal controls next to a participant's AC: sword, amount field, healing cross. Pressing the sword or
 * cross applies the typed amount to that participant and clears the field; with nothing valid typed it focuses
 * the field instead. See docs/ui/Initiative View.md#Damage and heal buttons
 */
export type StrikeKind = 'damage' | 'heal';

/** A positive whole number, or null. */
export function parseAmount(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value > 0 ? value : null;
}

/** Hit points after damage (temporary HP absorb it first) or healing (up to the maximum). */
export function hitPointsAfter(hp: HitPoints, kind: StrikeKind, amount: number): HitPoints {
  return kind === 'damage' ? applyDamage(hp, amount) : applyHealing(hp, amount);
}
