import type { HitPoints } from '../../types/statSheet';
import { applyDamage, applyHealing } from './turnOrder';

/**
 * Damage and heal buttons (sword and healing cross next to a participant's AC). Clicking one opens an amount field
 * right next to it; Enter deals the damage or healing to that participant. At most one field is open in a view.
 * See docs/ui/Initiative View.md#Damage and heal buttons
 */
export type StrikeKind = 'damage' | 'heal';

export interface Strike {
  /** Participant whose button was clicked; the amount applies to them. */
  participant: string;
  kind: StrikeKind;
  amount: string;
}

/** A hit or healing to apply now. */
export interface StrikeHit {
  participant: string;
  kind: StrikeKind;
  amount: number;
}

/** A positive whole number, or null. */
export function parseAmount(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value > 0 ? value : null;
}

/**
 * Clicking a button opens its field (closing any other one); clicking it again closes it. Switching between sword
 * and cross of the same participant keeps the typed amount.
 */
export function strikeAfterClick(strike: Strike | null, participant: string, kind: StrikeKind): Strike | null {
  if (strike?.participant !== participant) return { participant, kind, amount: '' };
  return strike.kind === kind ? null : { ...strike, kind };
}

/** Enter in the field: applies a valid amount and closes; otherwise nothing happens. */
export function strikeAfterEnter(strike: Strike): { strike: Strike | null; hit?: StrikeHit } {
  const amount = parseAmount(strike.amount);
  if (amount === null) return { strike };
  return { strike: null, hit: { participant: strike.participant, kind: strike.kind, amount } };
}

/** Hit points after the hit (temporary HP absorb damage first). */
export function hitPointsAfter(hp: HitPoints, hit: StrikeHit): HitPoints {
  return hit.kind === 'damage' ? applyDamage(hp, hit.amount) : applyHealing(hp, hit.amount);
}
