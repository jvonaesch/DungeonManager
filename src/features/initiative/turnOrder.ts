import type { Participant } from '../../types/initiative';

/** Highest initiative first; ties broken by dexterity modifier (if known). See docs/data/Initiative Format.md */
export function sortByInitiative(participants: Participant[]): Participant[] {
  return [...participants].sort(
    (a, b) => (b.initiative ?? -Infinity) - (a.initiative ?? -Infinity) || (b.dexModifier ?? 0) - (a.dexModifier ?? 0),
  );
}
