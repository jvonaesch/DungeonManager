/**
 * Dragging an ability of a library source (Draw Steel's abilities of the Steel Compendium). The JSON is
 * `{ ability }`: a plain object with a `name`, in the shape the game system's abilities section stores. The section
 * that takes abilities reads it; nothing else in the app does. See docs/concepts/Library Sources.md
 */
export const ABILITY_DRAG_TYPE = 'application/x-dungeon-manager-ability';

/** Reads the drag data of an ability, or null when it is not one. */
export function readAbilityDrag(text: string): { ability: Record<string, unknown> & { name: string } } | null {
  try {
    const data = JSON.parse(text) as { ability?: { name?: unknown } };
    if (typeof data.ability?.name !== 'string') return null;
    return data as { ability: Record<string, unknown> & { name: string } };
  } catch {
    return null;
  }
}
