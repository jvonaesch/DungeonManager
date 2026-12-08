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
