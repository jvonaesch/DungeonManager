import { z } from 'zod';
import type { Initiative, Participant, TurnUsed } from '../../types/initiative';
import type { StatSheet } from '../../types/statSheet';

/**
 * Resources shown in the initiative resource panel: per-turn actions and movement (reset on the participant's
 * turn) and the linked sheet's spell slots and custom resources. See docs/ui/Initiative View.md#Resource panel
 */

/** The once-per-turn actions, in display order. */
export const TURN_ACTIONS = ['action', 'bonusAction', 'reaction', 'interaction'] as const;
export type TurnAction = (typeof TURN_ACTIONS)[number];

export const TURN_ACTION_LABELS: Record<TurnAction, string> = {
  action: 'Action',
  bonusAction: 'Bonus action',
  reaction: 'Reaction',
  interaction: 'Interaction',
};

/** Speed in feet without a linked sheet (and without a stored `speed`). */
export const DEFAULT_SPEED = 30;

/** Walking speed: from the linked sheet, else the participant's own, else 30 ft. */
export function speedOf(p: Participant, sheet: StatSheet | undefined): number {
  return sheet ? sheet.speed : (p.speed ?? DEFAULT_SPEED);
}

/** Movement left this turn (never below 0). */
export function movementLeft(p: Participant, speed: number): number {
  return Math.max(0, speed - (p.turnUsed?.movement ?? 0));
}

/** `turnUsed` with one value changed; undefined once nothing is used (keeps files tidy). */
export function withTurnUsed(p: Participant, patch: Partial<TurnUsed>): TurnUsed | undefined {
  const next: TurnUsed = { ...p.turnUsed, ...patch };
  for (const key of Object.keys(next) as (keyof TurnUsed)[]) if (!next[key]) delete next[key];
  return Object.keys(next).length > 0 ? next : undefined;
}

/** Movement spent so that `left` feet remain (clamped to 0…speed). */
export function movementUsedFor(left: number, speed: number): number {
  return Math.max(0, speed - Math.min(speed, Math.max(0, left)));
}

/** The participant whose turn it is, if any. */
export function activeParticipant(init: Initiative): Participant | undefined {
  return init.participants[Math.min(init.currentTurn, init.participants.length - 1)];
}

/**
 * Starts the turn of the active participant: their actions, reaction and movement are available again, and so
 * are per-turn custom resources of a template copy (`resourcesUsed`; synced sheets are reset with
 * {@link sheetWithTurnStarted}). `sheet` is the participant's linked sheet, if any.
 * Called whenever a turn begins (Next turn, or a click on a participant's turn dot), not on Previous.
 */
export function startTurn(init: Initiative, sheet?: StatSheet): Initiative {
  const active = activeParticipant(init);
  if (!active) return init;
  const perTurn = sheet && !active.sync ? sheetResources(sheet).filter((r) => r.perTurn) : [];
  let resourcesUsed = active.resourcesUsed;
  for (const r of perTurn) if (resourcesUsed?.[r.key]) resourcesUsed = withResourceUsed({ resourcesUsed }, r.key, 0);
  if (!active.turnUsed && resourcesUsed === active.resourcesUsed) return init;
  return {
    ...init,
    participants: init.participants.map((p) => (p === active ? { ...p, turnUsed: undefined, resourcesUsed } : p)),
  };
}

/** The sheet with its per-turn resources full again; the same object when nothing was used. */
export function sheetWithTurnStarted(sheet: StatSheet): StatSheet {
  return sheetResources(sheet)
    .filter((r) => r.perTurn && r.used > 0)
    .reduce((next, r) => sheetWithResourceUsed(next, r.key, 0), sheet);
}

/** A countable resource of a sheet: a spell slot level or a custom resource such as ki points. */
export interface SheetResource {
  /** Stable key: `slot:3` for level 3 spell slots, `resource:Ki points` for custom resources. */
  key: string;
  label: string;
  /** Singular for button labels, e.g. "level 3 slot" or "ki point". */
  unit: string;
  group: 'slot' | 'custom';
  max: number;
  used: number;
  /** Comes back at the start of the participant's turn (custom resources with `recharge: "turn"`). */
  perTurn?: true;
}

/**
 * Custom resources of a sheet (`resources`, e.g. ki points). Read loosely so sheets without the field, or with
 * a malformed one, simply show none.
 */
const customResourcesSchema = z.array(
  z.looseObject({
    name: z.string(),
    max: z.number().int().min(0),
    used: z.number().int().min(0),
    recharge: z.unknown().optional(),
  }),
);
function customResources(sheet: StatSheet): { name: string; max: number; used: number; recharge?: unknown }[] {
  const parsed = customResourcesSchema.safeParse((sheet as Record<string, unknown>).resources);
  return parsed.success ? parsed.data : [];
}

/** Singular of a resource name for button labels: "Ki points" → "ki point". */
function unitOf(name: string): string {
  const lower = name.trim().toLowerCase();
  return lower.endsWith('s') && !lower.endsWith('ss') ? lower.slice(0, -1) : lower;
}

/** Spell slots (by level) and custom resources of a sheet, with the amounts stored on the sheet. */
export function sheetResources(sheet: StatSheet): SheetResource[] {
  const slots = [...(sheet.spellcasting?.slots ?? [])]
    .filter((s) => s.max > 0)
    .sort((a, b) => a.level - b.level)
    .map<SheetResource>((s) => ({
      key: `slot:${s.level}`,
      label: `Level ${s.level}`,
      unit: `level ${s.level} slot`,
      group: 'slot',
      max: s.max,
      used: Math.min(s.used, s.max),
    }));
  const custom = customResources(sheet)
    .filter((r) => r.name.trim() && r.max > 0)
    .map<SheetResource>((r) => ({
      key: `resource:${r.name}`,
      label: r.name,
      unit: unitOf(r.name),
      group: 'custom',
      max: r.max,
      used: Math.min(r.used, r.max),
      ...(r.recharge === 'turn' ? { perTurn: true as const } : {}),
    }));
  return [...slots, ...custom];
}

/**
 * The resources of a participant. Synced participants use the amounts on the sheet; template copies
 * (creatures) start full and track what they used in `resourcesUsed`, so each copy has its own.
 */
export function participantResources(p: Participant, sheet: StatSheet | undefined): SheetResource[] {
  if (!sheet) return [];
  const all = sheetResources(sheet);
  if (p.sync) return all;
  return all.map((r) => ({ ...r, used: Math.min(r.max, p.resourcesUsed?.[r.key] ?? 0) }));
}

/** The sheet with one resource's used amount changed (for synced participants). */
export function sheetWithResourceUsed(sheet: StatSheet, key: string, used: number): StatSheet {
  if (key.startsWith('slot:') && sheet.spellcasting) {
    const level = Number(key.slice(5));
    const slots = sheet.spellcasting.slots.map((s) =>
      s.level === level ? { ...s, used: Math.max(0, Math.min(s.max, used)) } : s,
    );
    return { ...sheet, spellcasting: { ...sheet.spellcasting, slots } };
  }
  if (key.startsWith('resource:')) {
    const name = key.slice(9);
    const list = (sheet as Record<string, unknown>).resources;
    if (!Array.isArray(list)) return sheet;
    const resources = list.map((r: { name?: unknown; max?: unknown }) =>
      r?.name === name ? { ...r, used: Math.max(0, Math.min(Number(r.max) || 0, used)) } : r,
    );
    return { ...sheet, resources } as StatSheet;
  }
  return sheet;
}

/** `resourcesUsed` of a template copy with one amount changed; undefined once nothing is used. */
export function withResourceUsed(
  p: Pick<Participant, 'resourcesUsed'>,
  key: string,
  used: number,
): Record<string, number> | undefined {
  const next = { ...p.resourcesUsed };
  if (used > 0) next[key] = used;
  else delete next[key];
  return Object.keys(next).length > 0 ? next : undefined;
}
