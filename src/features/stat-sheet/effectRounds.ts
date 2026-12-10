/**
 * Durations of status effects: rounds left by effect name, kept wherever the effects live (a stat sheet, a party
 * member, an initiative participant). The count goes down by one with every new initiative round and up again when
 * the encounter goes back a round; at 0 or below the effect is expired but stays until removed, so going back
 * restores it. See docs/ui/Status Effect Durations.md
 */
export type EffectRounds = Record<string, number>;

/** Rounds left of an effect (0 = expired), or null for an effect without a duration. */
export function roundsLeft(rounds: EffectRounds | undefined, effect: string): number | null {
  const left = rounds?.[effect];
  return left === undefined ? null : Math.max(0, left);
}

/** Whether an effect with a duration has run out. */
export const isExpired = (rounds: EffectRounds | undefined, effect: string): boolean =>
  roundsLeft(rounds, effect) === 0;

/** Sets (or with null clears) an effect's rounds left; undefined when no duration is left. */
export function withRoundsLeft(
  rounds: EffectRounds | undefined,
  effect: string,
  left: number | null,
): EffectRounds | undefined {
  const next = { ...rounds };
  if (left === null) delete next[effect];
  else next[effect] = left;
  return Object.keys(next).length > 0 ? next : undefined;
}

/** Durations of the given effects only (removed effects lose theirs); undefined when none is left. */
export function pruneEffectRounds(rounds: EffectRounds | undefined, effects: string[]): EffectRounds | undefined {
  if (!rounds) return undefined;
  const kept = Object.entries(rounds).filter(([name]) => effects.includes(name));
  return kept.length > 0 ? Object.fromEntries(kept) : undefined;
}

/** Durations after `passed` rounds (negative: going back). The same object when nothing changes. */
export function passRounds(rounds: EffectRounds | undefined, passed: number): EffectRounds | undefined {
  if (!rounds || passed === 0) return rounds;
  return Object.fromEntries(Object.entries(rounds).map(([name, left]) => [name, left - passed]));
}

/**
 * Durations after a change of status effects: the given ones, or the current ones without those of removed effects.
 * Returns `current` itself when nothing changes, so callers can tell whether to write.
 */
export function effectRoundsAfter(
  current: EffectRounds | undefined,
  values: { statusEffects?: string[]; effectRounds?: EffectRounds },
): EffectRounds | undefined {
  if ('effectRounds' in values) return values.effectRounds;
  if (!values.statusEffects || !current) return current;
  const pruned = pruneEffectRounds(current, values.statusEffects);
  return pruned && Object.keys(pruned).length === Object.keys(current).length ? current : pruned;
}
