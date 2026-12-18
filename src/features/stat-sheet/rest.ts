import type { SpellSlot, StatSheet } from '../../types/statSheet';
import type { GameSystem, RestKind } from '../../systems/types';
import { regainHitDice } from './hitDice';

/**
 * Short and long rests: which resources of a stat sheet come back. See docs/ui/Stat Sheet View.md#Rests
 *
 * - Short rest: custom resources that recharge on a short rest (or every turn), and spell slot levels set to
 *   recharge on a short rest (e.g. pact magic).
 * - Long rest: all spell slots, every custom resource with a recharge, hit points to the maximum (no temporary
 *   hit points) and death saves cleared.
 *
 * - Long rest also: half of the spent hit dice (at least one) come back. Spending hit dice on a short rest is a
 *   separate step (`spendHitDice` in hitDice.ts).
 *
 * Resources without a recharge are left alone.
 */
export type { RestKind };

/** The rests of a game system: its kinds, names and what it restores on top of the core (see `GameSystem.rests`). */
export type SystemRests = Pick<GameSystem, 'rests'>;

export const REST_LABELS: Record<RestKind, string> = { short: 'Short rest', long: 'Long rest' };

export interface RestResult {
  sheet: StatSheet;
  /** What came back, e.g. ["Ki points", "Spell slots"]; empty when nothing was used. */
  restored: string[];
}

const RECHARGES: Record<RestKind, readonly string[]> = { short: ['turn', 'short'], long: ['turn', 'short', 'long'] };

/** The name of a rest in a system, e.g. *Respite* for Draw Steel's long rest. */
export function restLabel(kind: RestKind, system?: SystemRests): string {
  return system?.rests.labels[kind] ?? REST_LABELS[kind];
}

/** Takes a rest; a system's own step (`rests.after`) runs after the core one. */
export function restSheet(sheet: StatSheet, kind: RestKind, system?: SystemRests): RestResult {
  const core = coreRest(sheet, kind);
  const extra = system?.rests.after?.(core.sheet, kind);
  return extra ? { sheet: extra.sheet, restored: [...core.restored, ...extra.restored] } : core;
}

function coreRest(sheet: StatSheet, kind: RestKind): RestResult {
  const restored: string[] = [];
  let next: StatSheet = sheet;

  const resources = sheet.resources;
  if (resources?.some((r) => r.used > 0 && r.recharge && RECHARGES[kind].includes(r.recharge))) {
    next = {
      ...next,
      resources: resources.map((r) => {
        if (r.used === 0 || !r.recharge || !RECHARGES[kind].includes(r.recharge)) return r;
        restored.push(r.name || 'Unnamed resource');
        return { ...r, used: 0 };
      }),
    };
  }

  // Spell slots: every level on a long rest, levels with `recharge: "short"` on a short rest too.
  const sc = next.spellcasting;
  const back = (s: SpellSlot) => s.used > 0 && (kind === 'long' || s.recharge === 'short');
  if (sc?.slots.some(back)) {
    next = { ...next, spellcasting: { ...sc, slots: sc.slots.map((s) => (back(s) ? { ...s, used: 0 } : s)) } };
    restored.push('Spell slots');
  }

  if (kind === 'long') {
    const regained = regainHitDice(next);
    if (regained !== next) {
      next = regained;
      restored.push('Hit dice');
    }
    const hp = next.hitPoints;
    if (hp.current < hp.max || hp.temp !== 0) {
      next = { ...next, hitPoints: { ...hp, current: Math.max(hp.current, hp.max), temp: 0 } };
      restored.push('Hit points');
    }
    if (next.deathSaves && (next.deathSaves.successes > 0 || next.deathSaves.failures > 0)) {
      next = { ...next };
      delete next.deathSaves;
      restored.push('Death saves');
    }
  }
  return { sheet: next, restored };
}

/** "Short rest: Ki points and Spell slots back." / "Long rest: nothing to restore." */
export function restMessage(kind: RestKind, restored: string[], who?: string, system?: SystemRests): string {
  const what =
    restored.length === 0
      ? 'nothing to restore'
      : restored.length === 1
        ? `${restored[0]} back`
        : `${restored.slice(0, -1).join(', ')} and ${restored[restored.length - 1]} back`;
  return `${restLabel(kind, system)}${who ? ` (${who})` : ''}: ${what}.`;
}
