import type { Attack } from '../../types/statSheet';

/** Drag data of an attack of a stat sheet (JSON `{ file, index, attack }`), so it can be dropped onto another sheet. */
/** Set next to the attack when its damage is a negative (healing) roll: the type is readable while dragging, the data is not. */
export const HEALING_DRAG_TYPE = 'application/x-dungeon-manager-healing';
export const ATTACK_DRAG_TYPE = 'application/x-dungeon-manager-attack';

export interface AttackDrag {
  /** The sheet the attack comes from. */
  file: string;
  /** Its position in that sheet's attacks. */
  index: number;
  attack: Attack;
}

/** Reads the drag data of an attack, or null when it is not one. */
export function readAttackDrag(raw: string): AttackDrag | null {
  try {
    const data = JSON.parse(raw) as { file?: unknown; index?: unknown; attack?: Partial<Attack> };
    if (typeof data.file !== 'string' || typeof data.index !== 'number' || typeof data.attack?.name !== 'string') {
      return null;
    }
    return {
      file: data.file,
      index: data.index,
      attack: { ...data.attack, damage: data.attack.damage ?? '' } as Attack,
    };
  } catch {
    return null;
  }
}

/** The attacks with `attack` inserted before position `at` (the end when `at` is past the list). */
export function insertAttack(attacks: Attack[], at: number, attack: Attack): Attack[] {
  const i = Math.max(0, Math.min(at, attacks.length));
  return [...attacks.slice(0, i), attack, ...attacks.slice(i)];
}

/** The attacks without the one at `index`, but only if it is still `attack` (a moved attack may have changed since). */
export function withoutAttack(attacks: Attack[], index: number, attack: Attack): Attack[] | null {
  const current = attacks[index];
  if (!current || JSON.stringify(current) !== JSON.stringify(attack)) return null;
  return attacks.filter((_, i) => i !== index);
}

let taken = false;
let own = false;

/** The sheet the drag started in calls this at drag start, and `endAttackDrag` at its end. */
export function startAttackDrag() {
  taken = false;
  own = true;
}

/** Ends the drag; true when another sheet took the attack, which a move then removes from the sheet it came from. */
export function endAttackDrag(): boolean {
  own = false;
  const result = taken;
  taken = false;
  return result;
}

/** Called by the sheet that took the dragged attack. */
export function markAttackTaken() {
  taken = true;
}

/** Whether an attack drag that started in a sheet is going on (a sheet ignores its own drags: those reorder). */
export function isOwnAttackDrag() {
  return own;
}
