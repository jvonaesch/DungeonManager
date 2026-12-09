import type { Initiative, Participant } from '../../types/initiative';
import type { HitPoints, StatSheet } from '../../types/statSheet';
import { abilityModifier, initiativeBonus } from '../stat-sheet/abilities';

/**
 * Pure helpers for Initiative files: turn order, rounds, adding/removing participants and HP changes.
 * Participants are stored in turn order and `currentTurn` indexes into them. See docs/data/Initiative Format.md
 */

/** Highest initiative first; ties broken by dexterity modifier (if known); unrolled last. Stable otherwise. */
export function sortByInitiative(participants: Participant[]): Participant[] {
  return [...participants].sort(
    (a, b) => (b.initiative ?? -Infinity) - (a.initiative ?? -Infinity) || (b.dexModifier ?? 0) - (a.dexModifier ?? 0),
  );
}

/** Whether the participants are already in turn order. */
export function isSorted(participants: Participant[]): boolean {
  return sortByInitiative(participants).every((p, i) => p === participants[i]);
}

/** Whether the participant takes part in the turn order. Participants without initiative never get a turn. */
export function hasInitiative(p: Participant): boolean {
  return p.initiative !== null;
}

/** Splits the participants into those with initiative (in turn order) and those without, keeping the stored order. */
export function splitByInitiative(participants: Participant[]): { ranked: Participant[]; unranked: Participant[] } {
  return { ranked: participants.filter(hasInitiative), unranked: participants.filter((p) => !hasInitiative(p)) };
}

/**
 * Index of the participant whose turn it is, or -1 when nobody has initiative. When `currentTurn` points at a
 * participant without initiative (theirs was cleared, or they were never rolled), the turn is with the next
 * participant who has one, wrapping around to the first.
 */
export function turnIndex(init: Initiative): number {
  const { participants } = init;
  const from = Math.max(0, init.currentTurn);
  for (let i = from; i < participants.length; i++) if (hasInitiative(participants[i])) return i;
  for (let i = 0; i < Math.min(from, participants.length); i++) if (hasInitiative(participants[i])) return i;
  return -1;
}

/** The participant whose turn it is, if any (never one without initiative). */
export function activeParticipant(init: Initiative): Participant | undefined {
  return init.participants[turnIndex(init)];
}

/** Sorts the participants into turn order; the active participant stays active. */
export function sortTurnOrder(init: Initiative): Initiative {
  const active = activeParticipant(init);
  const participants = sortByInitiative(init.participants);
  const index = active ? participants.indexOf(active) : 0;
  return { ...init, participants, currentTurn: Math.max(0, index) };
}

/** Advances to the next participant with initiative; after the last one a new round starts. */
export function nextTurn(init: Initiative): Initiative {
  const current = turnIndex(init);
  if (current < 0) return init;
  const next = init.participants.findIndex((p, i) => i > current && hasInitiative(p));
  return next < 0
    ? { ...init, currentTurn: turnIndex({ ...init, currentTurn: 0 }), round: init.round + 1 }
    : { ...init, currentTurn: next };
}

/** Whether there is a turn to go back to (not on the first turn of round 1, nor without anyone in the order). */
export function hasPreviousTurn(init: Initiative): boolean {
  const current = turnIndex(init);
  return current >= 0 && (init.round > 1 || init.participants.slice(0, current).some(hasInitiative));
}

/** Rounds left of a status effect with a duration (0 = expired), or null for effects without one. */
export function effectRoundsLeft(p: Participant, effect: string, round: number): number | null {
  const end = p.effectEnds?.[effect];
  return end === undefined ? null : Math.max(0, end - round);
}

/** Sets (or with null clears) how many rounds a status effect lasts from the current round on. */
export function setEffectRounds(
  p: Participant,
  effect: string,
  rounds: number | null,
  round: number,
): Record<string, number> | undefined {
  const ends = { ...p.effectEnds };
  if (rounds === null) delete ends[effect];
  else ends[effect] = round + rounds;
  return Object.keys(ends).length > 0 ? ends : undefined;
}

/** Durations of the given effects only (removed effects lose theirs); undefined when none is left. */
export function pruneEffectEnds(
  ends: Record<string, number> | undefined,
  effects: string[],
): Record<string, number> | undefined {
  if (!ends) return undefined;
  const kept = Object.entries(ends).filter(([name]) => effects.includes(name));
  return kept.length > 0 ? Object.fromEntries(kept) : undefined;
}

/** Index of the last participant with initiative before `end`, or -1. */
function lastRankedBefore(participants: Participant[], end: number): number {
  for (let i = end - 1; i >= 0; i--) if (hasInitiative(participants[i])) return i;
  return -1;
}

/** Goes back one participant with initiative; before the first one the previous round's last turn (never below round 1). */
export function previousTurn(init: Initiative): Initiative {
  const current = turnIndex(init);
  if (current < 0) return init;
  const before = lastRankedBefore(init.participants, current);
  if (before >= 0) return { ...init, currentTurn: before };
  if (init.round <= 1) return { ...init, currentTurn: current };
  const last = lastRankedBefore(init.participants, init.participants.length);
  return { ...init, currentTurn: last, round: init.round - 1 };
}

/** Back to round 1, first turn; initiative values are cleared so they can be rolled again. */
export function resetEncounter(init: Initiative): Initiative {
  return {
    ...init,
    round: 1,
    currentTurn: 0,
    participants: init.participants.map((p) => ({ ...p, initiative: null })),
  };
}

/** Replaces one participant (by id). */
export function updateParticipant(init: Initiative, id: string, patch: Partial<Participant>): Initiative {
  return { ...init, participants: init.participants.map((p) => (p.id === id ? { ...p, ...patch } : p)) };
}

/** Appends participants at the end of the turn order. */
export function addParticipants(init: Initiative, added: Participant[]): Initiative {
  return { ...init, participants: [...init.participants, ...added] };
}

/** Removes a participant; the turn stays with the same participant, or moves on if the active one is removed. */
export function removeParticipant(init: Initiative, id: string): Initiative {
  const index = init.participants.findIndex((p) => p.id === id);
  if (index < 0) return init;
  const participants = init.participants.filter((p) => p.id !== id);
  let currentTurn = init.currentTurn > index ? init.currentTurn - 1 : init.currentTurn;
  if (currentTurn >= participants.length) currentTurn = 0;
  return { ...init, participants, currentTurn: Math.max(0, currentTurn) };
}

/**
 * Moves a participant one place up (-1) or down (+1) among the participants on the same side of the separator
 * (with or without initiative), e.g. to settle a tie by hand.
 */
export function moveParticipant(init: Initiative, id: string, delta: -1 | 1): Initiative {
  const from = init.participants.findIndex((p) => p.id === id);
  if (from < 0) return init;
  const ranked = hasInitiative(init.participants[from]);
  let to = from + delta;
  while (to >= 0 && to < init.participants.length && hasInitiative(init.participants[to]) !== ranked) to += delta;
  if (to < 0 || to >= init.participants.length) return init;
  const participants = [...init.participants];
  [participants[from], participants[to]] = [participants[to], participants[from]];
  const active = activeParticipant(init);
  return { ...init, participants, currentTurn: active ? participants.indexOf(active) : 0 };
}

/** A name not used by another participant: "Goblin", then "Goblin 2", "Goblin 3", … */
export function uniqueName(name: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(name)) return name;
  for (let n = 2; ; n++) if (!used.has(`${name} ${n}`)) return `${name} ${n}`;
}

/**
 * Names for `count` copies of a creature: "Goblin" for a single first copy, otherwise numbered copies that
 * continue after the ones already there ("Goblin 1", "Goblin 2", … or "Goblin 2" after a plain "Goblin").
 */
export function creatureNames(base: string, count: number, taken: Iterable<string>): string[] {
  const used = new Set(taken);
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const numbered = [...used].some((n) => new RegExp(`^${escaped} \\d+$`).test(n));
  if (count === 1 && !used.has(base) && !numbered) return [base];
  const names: string[] = [];
  for (let n = used.has(base) ? 2 : 1; names.length < count; n++)
    if (!used.has(`${base} ${n}`)) names.push(`${base} ${n}`);
  return names;
}

/** An id derived from the name, unique within the file. */
export function uniqueId(name: string, taken: Iterable<string>): string {
  const base =
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'participant';
  return uniqueName(base, taken).replace(/ /g, '-');
}

/** An ad-hoc participant without a stat sheet. */
export function adHocParticipant(init: Initiative, name: string): Participant {
  const unique = uniqueName(
    name.trim() || 'Participant',
    init.participants.map((p) => p.name),
  );
  return {
    id: uniqueId(
      unique,
      init.participants.map((p) => p.id),
    ),
    name: unique,
    initiative: null,
    hp: { current: 10, max: 10, temp: 0 },
    statusEffects: [],
    concentration: null,
  };
}

/**
 * `count` participants linked to a stat sheet. Characters sync their live values with the sheet;
 * creatures use the sheet as a template, so each copy tracks its own HP. Copies are numbered.
 */
export function participantsFromSheet(init: Initiative, path: string, sheet: StatSheet, count = 1): Participant[] {
  const names = init.participants.map((p) => p.name);
  const ids = init.participants.map((p) => p.id);
  const base = sheet.name.trim() || 'Unnamed';
  const sync = sheet.kind === 'character';
  const wanted = sync ? [uniqueName(base, names)] : creatureNames(base, count, names);
  const result: Participant[] = [];
  for (const name of wanted) {
    const id = uniqueId(name, ids);
    ids.push(id);
    result.push({
      id,
      name,
      statSheet: path,
      sync,
      initiative: null,
      dexModifier: abilityModifier(sheet.abilities.dex),
      hp: sync ? { ...sheet.hitPoints } : { current: sheet.hitPoints.max, max: sheet.hitPoints.max, temp: 0 },
      statusEffects: sync ? [...sheet.statusEffects] : [],
      concentration: sync ? sheet.concentration : null,
    });
  }
  return result;
}

/**
 * Participants from a stat sheet template that has no file (from the library, or an SRD creature): unlinked copies that take
 * the sheet's hit points, armor class, speed and initiative bonus. Creatures can be added `count` times
 * (numbered), characters once.
 */
export function participantsFromTemplate(init: Initiative, sheet: StatSheet, count = 1): Participant[] {
  const names = init.participants.map((p) => p.name);
  const ids = init.participants.map((p) => p.id);
  const base = sheet.name.trim() || 'Unnamed';
  const wanted = sheet.kind === 'character' ? [uniqueName(base, names)] : creatureNames(base, count, names);
  return wanted.map((name) => {
    const id = uniqueId(name, ids);
    ids.push(id);
    return {
      id,
      name,
      initiative: null,
      dexModifier: initiativeBonus(sheet),
      armorClass: sheet.armorClass,
      speed: sheet.speed,
      hp: { current: sheet.hitPoints.max, max: sheet.hitPoints.max, temp: 0 },
      statusEffects: [],
      concentration: null,
    };
  });
}

/** Damage takes temporary hit points first; current HP does not drop below 0. */
export function applyDamage(hp: HitPoints, amount: number): HitPoints {
  const fromTemp = Math.min(hp.temp, Math.max(0, amount));
  return { ...hp, temp: hp.temp - fromTemp, current: Math.max(0, hp.current - (Math.max(0, amount) - fromTemp)) };
}

/** Healing raises current HP up to the maximum (from 0 if it was negative). */
export function applyHealing(hp: HitPoints, amount: number): HitPoints {
  return { ...hp, current: Math.min(hp.max, Math.max(0, hp.current) + Math.max(0, amount)) };
}

/** Down: no hit points left. */
export function isDown(hp: HitPoints): boolean {
  return hp.current <= 0;
}
