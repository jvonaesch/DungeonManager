import type { DeathSaves, HitPoints } from '../../types/statSheet';

/**
 * Death saves of downed characters in the Initiative view. See docs/ui/Initiative View.md#Death saves
 */

export const NO_DEATH_SAVES: DeathSaves = { successes: 0, failures: 0 };

/** Three failed death saves: the character is dead. */
export function isDead(saves: DeathSaves | undefined): boolean {
  return (saves?.failures ?? 0) >= 3;
}

/** Whether a change of death saves just killed the character. */
export function justDied(before: DeathSaves | undefined, after: DeathSaves | undefined): boolean {
  return !isDead(before) && isDead(after);
}

/**
 * Death saves after a hit point change: healed from 0 (or below) to above 0 resets them, like on the stat sheet.
 * Returns undefined when nothing changes.
 */
export function deathSavesAfterHpChange(
  before: HitPoints,
  after: HitPoints,
  saves: DeathSaves | undefined,
): DeathSaves | undefined {
  const healed = before.current <= 0 && after.current > 0;
  return healed && saves && (saves.successes > 0 || saves.failures > 0) ? { ...NO_DEATH_SAVES } : undefined;
}

/** Three successful death saves: stable at 0 hit points. */
export function isStable(saves: DeathSaves | undefined): boolean {
  return (saves?.successes ?? 0) >= 3;
}

/**
 * Death saves after damage (D&D 5e), from the hit points before the hit and the damage dealt:
 * - Damage left over after dropping to 0 that equals or exceeds the maximum HP kills outright (three failures).
 * - Damage while already at 0 HP is a failed death save, or three when it equals or exceeds the maximum HP.
 *   A stable character starts over with that failure.
 * Temporary hit points absorb damage first. Returns undefined when nothing changes.
 */
export function deathSavesAfterDamage(
  before: HitPoints,
  damage: number,
  saves: DeathSaves | undefined,
): DeathSaves | undefined {
  const rest = damage - before.temp;
  if (rest <= 0 || isDead(saves)) return undefined;
  const current = saves ?? NO_DEATH_SAVES;
  if (before.current > 0) {
    return rest - before.current >= before.max ? { successes: current.successes, failures: 3 } : undefined;
  }
  if (rest >= before.max) return { successes: current.successes, failures: 3 };
  if (isStable(current)) return { successes: 0, failures: 1 };
  return { successes: current.successes, failures: Math.min(3, current.failures + 1) };
}

export type DeathSaveOutcome = 'regain' | 'success' | 'failure' | 'double-failure';

/** A death save roll (plain d20): 20 regains 1 HP, 10 or higher succeeds, 1 counts as two failures. */
export function deathSaveOutcome(roll: number): DeathSaveOutcome {
  if (roll >= 20) return 'regain';
  if (roll >= 10) return 'success';
  return roll <= 1 ? 'double-failure' : 'failure';
}

/** Death saves after a roll, counted from the saves before it (so a reroll replaces the earlier result). */
export function deathSavesAfterRoll(base: DeathSaves | undefined, roll: number): DeathSaves {
  const saves = base ?? NO_DEATH_SAVES;
  switch (deathSaveOutcome(roll)) {
    case 'regain':
      return { ...NO_DEATH_SAVES };
    case 'success':
      return { ...saves, successes: Math.min(3, saves.successes + 1) };
    case 'failure':
      return { ...saves, failures: Math.min(3, saves.failures + 1) };
    case 'double-failure':
      return { ...saves, failures: Math.min(3, saves.failures + 2) };
  }
}
