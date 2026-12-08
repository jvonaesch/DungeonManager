import type { HitPoints } from '../../types/statSheet';

/**
 * Concentration saves after damage (D&D 5e): a Constitution save with DC 10 or half the damage taken,
 * whichever is higher, up to DC 30. See docs/ui/Initiative View.md#Concentration saves
 */

/** A pending or rolled concentration save of one participant. Kept per view, not saved in the file. */
export interface SaveCheck {
  kind: 'save';
  /** Damage that caused the save. */
  damage: number;
  dc: number;
  /** Total of the save once rolled. */
  result: number | null;
}

/**
 * A downed (0 HP) or dead (three failed death saves) participant is still concentrating:
 * no save, just a reminder to end it.
 */
export interface DownCheck {
  kind: 'down';
  dead: boolean;
}

export type ConcentrationCheck = SaveCheck | DownCheck;

export const MAX_CONCENTRATION_DC = 30;

export function concentrationDc(damage: number): number {
  return Math.min(MAX_CONCENTRATION_DC, Math.max(10, Math.floor(damage / 2)));
}

/** Hit points lost between two states, temporary HP included (0 for healing or no change). */
export function damageTaken(before: HitPoints, after: HitPoints): number {
  return Math.max(0, before.current + before.temp - (after.current + after.temp));
}

/**
 * The check a hit point change causes: only while concentrating and when hit points were lost.
 * Each new hit replaces an earlier check (every instance of damage needs its own save).
 * A participant dropped to 0 HP (or dead) makes no save; they get the reminder to end concentration instead.
 */
export function checkAfterDamage(
  concentration: string | null,
  before: HitPoints,
  after: HitPoints,
  dead = false,
): ConcentrationCheck | null {
  const damage = damageTaken(before, after);
  if (!concentration || damage <= 0) return null;
  return dead || after.current <= 0
    ? { kind: 'down', dead }
    : { kind: 'save', damage, dc: concentrationDc(damage), result: null };
}

export function savePassed(check: SaveCheck): boolean | null {
  return check.result === null ? null : check.result >= check.dc;
}
