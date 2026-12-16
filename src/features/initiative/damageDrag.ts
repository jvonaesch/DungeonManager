import type { DragEvent } from 'react';
import type { HitPoints } from '../../types/statSheet';
import { parseNotation } from '../dice/notation';
import { useRoller } from '../dice/rollerStore';
import { hitPointsAfter } from './strike';

/**
 * Dragging the damage (or, of a healing action, healing) button of an attack (attack list of the button bar in initiative and party) onto a
 * participant or party member rolls the damage for that target and applies it to its hit points. See
 * docs/ui/Initiative View.md#Dragging damage onto a target
 */
export const DAMAGE_DRAG_TYPE = 'application/x-dm-damage';

/** Set next to the damage when it is healing: the type is readable while dragging (the data is not), so the drop frame can be green. */
export const HEALING_DAMAGE_TYPE = 'application/x-dm-damage-healing';

export interface DamageDrag {
  /** Dice notation of the damage, e.g. "1d8+3". */
  notation: string;
  /** Caption of the roll, e.g. "Aria · Longsword damage". */
  label: string;
  /** A healing action: the total heals the target. */
  healing?: boolean;
}

export function startDamageDrag(e: DragEvent, drag: DamageDrag) {
  e.dataTransfer.setData(DAMAGE_DRAG_TYPE, JSON.stringify(drag));
  if (drag.healing) e.dataTransfer.setData(HEALING_DAMAGE_TYPE, '1');
  e.dataTransfer.effectAllowed = 'copy';
}

/** What a dragged damage does to its target while it is over a card: hurts (red frame) or heals (green). */
export const damageKind = (e: { dataTransfer: DataTransfer | null }): 'damage' | 'heal' =>
  e.dataTransfer?.types.includes(HEALING_DAMAGE_TYPE) ? 'heal' : 'damage';

export function carriesDamage(e: { dataTransfer: DataTransfer | null }): boolean {
  return !!e.dataTransfer?.types.includes(DAMAGE_DRAG_TYPE);
}

export function readDamageDrag(data: DataTransfer): DamageDrag | null {
  try {
    const raw = JSON.parse(data.getData(DAMAGE_DRAG_TYPE)) as Partial<DamageDrag>;
    return typeof raw.notation === 'string' && typeof raw.label === 'string'
      ? { notation: raw.notation, label: raw.label, healing: raw.healing === true }
      : null;
  } catch {
    return null;
  }
}

/**
 * Opens the dice popup for the dragged damage; the total is applied to `hp` (the hit points at the drop, so a
 * reroll in the popup replaces the first result instead of adding to it). Returns false when the notation is unreadable.
 */
export function rollDamageAt(
  drag: DamageDrag,
  targetName: string,
  hp: HitPoints,
  apply: (hp: HitPoints, total: number, healing: boolean) => void,
): boolean {
  const parsed = parseNotation(drag.notation);
  if (!parsed.ok) return false;
  const healing = !!drag.healing;
  useRoller.getState().openRoller(
    parsed.dice,
    `${drag.label} → ${targetName}`,
    Object.assign((total: number) => apply(hitPointsAfter(hp, healing ? 'heal' : 'damage', total), total, healing), {
      target: `${healing ? 'Healing' : 'Damage'} to ${targetName}`,
    }),
  );
  return true;
}
