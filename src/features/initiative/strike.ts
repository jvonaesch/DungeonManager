import type { HitPoints } from '../../types/statSheet';
import { applyDamage, applyHealing } from './turnOrder';

/**
 * Damage and heal tools (sword and healing cross next to a participant's AC). At most one amount field is open in a
 * view: either a tool was dragged onto a target first (the amount follows, Enter applies), or a tool was clicked
 * first (the amount is typed, then dragging the tool onto any participant applies it). See docs/ui/Initiative View.md
 */
export type StrikeKind = 'damage' | 'heal';

export interface Strike {
  /** Participant whose tool was used; the amount field shows next to it. */
  source: string;
  kind: StrikeKind;
  /** Participant the tool was dragged onto, or null while the amount comes first. */
  target: string | null;
  amount: string;
}

/** A hit or healing to apply now. */
export interface StrikeHit {
  target: string;
  kind: StrikeKind;
  amount: number;
}

/** A positive whole number, or null. */
export function parseAmount(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value > 0 ? value : null;
}

const isOpen = (strike: Strike | null, source: string, kind: StrikeKind): strike is Strike =>
  !!strike && strike.source === source && strike.kind === kind;

/** Clicking a tool opens its amount field (closing any other one); clicking it again closes it. */
export function strikeAfterClick(strike: Strike | null, source: string, kind: StrikeKind): Strike | null {
  return isOpen(strike, source, kind) ? null : { source, kind, target: null, amount: '' };
}

/**
 * A tool dropped onto a participant: with an amount typed first (click mode) it applies right away and closes,
 * otherwise the amount field opens next to the tool, aimed at that participant.
 */
export function strikeAfterDrop(
  strike: Strike | null,
  source: string,
  kind: StrikeKind,
  target: string,
): { strike: Strike | null; hit?: StrikeHit } {
  const amount = isOpen(strike, source, kind) && strike.target === null ? parseAmount(strike.amount) : null;
  if (amount !== null) return { strike: null, hit: { target, kind, amount } };
  return { strike: { source, kind, target, amount: '' } };
}

/** Enter in the amount field: applies to the target if there is one and the amount is valid. */
export function strikeAfterEnter(strike: Strike): { strike: Strike | null; hit?: StrikeHit } {
  const amount = parseAmount(strike.amount);
  if (strike.target === null || amount === null) return { strike };
  return { strike: null, hit: { target: strike.target, kind: strike.kind, amount } };
}

/** Hit points after the hit (temporary HP absorb damage first). */
export function hitPointsAfter(hp: HitPoints, hit: StrikeHit): HitPoints {
  return hit.kind === 'damage' ? applyDamage(hp, hit.amount) : applyHealing(hp, hit.amount);
}
