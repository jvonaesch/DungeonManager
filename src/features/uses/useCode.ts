/**
 * Inline code that spends something of a character: `` `action` ``, `` `bonus action` ``, `` `reaction` ``,
 * `` `interaction` ``, `` `resource: Ki points` `` and `` `spell: 3, wis` `` (a spell slot of that level, the ability is
 * only a note), each with an optional `; 2` for several. Plain text shows them bold; inside a stat sheet they are
 * buttons. See docs/ui/Markdown Fields.md#Spending buttons
 */
import type { StatSheet } from '../../types/statSheet';
import type { Initiative, TurnUsed } from '../../types/initiative';
import type { Participant } from '../../types/initiative';
import { participantResources, sheetResources, sheetWithResourceUsed, withTurnUsed } from '../initiative/resources';
import { activeParticipant } from '../initiative/turnOrder';

export type TurnKind = 'action' | 'bonusAction' | 'reaction' | 'interaction';

export type UseCode =
  | { kind: 'turn'; turn: TurnKind; quantity: number; label: string }
  | { kind: 'resource'; name: string; quantity: number; label: string }
  | { kind: 'slot'; level: number; ability?: string; quantity: number; label: string };

const TURN_WORDS: Record<string, TurnKind> = {
  action: 'action',
  'bonus action': 'bonusAction',
  reaction: 'reaction',
  interaction: 'interaction',
};
const TURN_LABELS: Record<TurnKind, string> = {
  action: 'Action',
  bonusAction: 'Bonus action',
  reaction: 'Reaction',
  interaction: 'Interaction',
};

/** Reads the text of an inline code; null when it is just code. */
export function parseUseCode(code: string): UseCode | null {
  // `; 2` at the end: how many are spent.
  const [body, rest, ...extra] = code.split(';');
  if (extra.length) return null;
  let quantity = 1;
  if (rest !== undefined) {
    if (!/^\s*\d+\s*$/.test(rest)) return null;
    quantity = Math.max(1, Number(rest));
  }
  const text = body.trim();
  const turn = TURN_WORDS[text.toLowerCase().replace(/\s+/g, ' ')];
  if (turn) return { kind: 'turn', turn, quantity, label: TURN_LABELS[turn] };
  const resource = /^resource\s*:\s*(.+)$/i.exec(text);
  if (resource && resource[1].trim()) {
    const name = resource[1].trim();
    return { kind: 'resource', name, quantity, label: name };
  }
  const slot = /^spell\s*:\s*(\d)\s*(?:,\s*([A-Za-z]+))?\s*$/i.exec(text);
  if (slot && Number(slot[1]) >= 1) {
    const level = Number(slot[1]);
    return {
      kind: 'slot',
      level,
      ...(slot[2] ? { ability: slot[2].toLowerCase() } : {}),
      quantity,
      label: `Level ${level} spell`,
    };
  }
  return null;
}

/**
 * The action a casting time asks for, found by keyword: "1 bonus action" → bonus action, "1 reaction, which you take
 * when …" → reaction, "1 action" → action. Longer times ("1 minute", "10 minutes") and rituals are not an action of the turn.
 */
export function castingTimeUse(castingTime: string): UseCode | null {
  const text = castingTime.trim().toLowerCase();
  const turn: TurnKind | null = /\bbonus action\b/.test(text)
    ? 'bonusAction'
    : /\breaction\b/.test(text)
      ? 'reaction'
      : /\baction\b/.test(text)
        ? 'action'
        : null;
  return turn ? { kind: 'turn', turn, quantity: 1, label: TURN_LABELS[turn] } : null;
}

/** The text a use shows, with the quantity when it is more than one. */
export const spendText = (use: UseCode) => (use.quantity > 1 ? `${use.label} ×${use.quantity}` : use.label);

/** What pressing a use did: the changed sheet, or why nothing happened. */
export type UseResult = { sheet: StatSheet } | { error: string };

/** Spends a resource or spell slot of the sheet; stops (without spending) when not enough is left. */
export function spendOnSheet(sheet: StatSheet, use: UseCode): UseResult {
  if (use.kind === 'turn') return { error: 'Needs an initiative' };
  const key = use.kind === 'slot' ? `slot:${use.level}` : `resource:${use.name}`;
  const found = sheetResources(sheet).find((r) =>
    use.kind === 'slot' ? r.key === key : r.key.toLowerCase() === key.toLowerCase(),
  );
  if (!found) return { error: use.kind === 'slot' ? `No level ${use.level} spell slots` : `No resource "${use.name}"` };
  if (found.used + use.quantity > found.max) return { error: `Not enough left (${found.max - found.used})` };
  return { sheet: sheetWithResourceUsed(sheet, found.key, found.used + use.quantity) };
}

/**
 * Marks an action of the turn as used for the participant that follows the stat sheet `sheetPath` (the one whose turn
 * it is when several do). Null when the initiative has no such participant.
 */
export function spendTurnAction(init: Initiative, sheetPath: string, turn: TurnKind): Initiative | null {
  const linked = init.participants.filter((p) => p.statSheet === sheetPath);
  if (!linked.length) return null;
  const active = activeParticipant(init);
  const target = linked.find((p) => p.id === active?.id) ?? linked[0];
  const patch: Partial<TurnUsed> = { [turn]: true };
  return {
    ...init,
    participants: init.participants.map((p) => (p === target ? { ...p, turnUsed: withTurnUsed(p, patch) } : p)),
  };
}

/** The resource a use names among a list of resources (slot by level, custom resource by name, case ignored). */
function findResource<T extends { key: string }>(resources: T[], use: UseCode): T | undefined {
  if (use.kind === 'turn') return undefined;
  const key = use.kind === 'slot' ? `slot:${use.level}` : `resource:${use.name}`;
  return resources.find((r) => r.key.toLowerCase() === key.toLowerCase());
}

/**
 * Pressing a use in the lists of a participant of an initiative or a member of a party: an action of the turn is
 * marked on the participant, resources and slots are spent on the sheet (synced) or on the copy (`onResource`).
 * Returns why nothing was spent, or nothing.
 */
export function spendForParticipant(
  p: Participant,
  sheet: StatSheet | undefined,
  use: UseCode,
  onUpdate: (patch: Partial<Participant>) => void,
  onResource: (key: string, used: number) => void,
): string | undefined {
  if (use.kind === 'turn') {
    onUpdate({ turnUsed: withTurnUsed(p, { [use.turn]: true }) });
    return undefined;
  }
  const found = findResource(participantResources(p, sheet), use);
  if (!found) return use.kind === 'slot' ? `No level ${use.level} spell slots` : `No resource "${use.name}"`;
  if (found.used + use.quantity > found.max) return `Not enough left (${found.max - found.used})`;
  onResource(found.key, found.used + use.quantity);
  return undefined;
}

/** Whether a resource or slot of the list cannot pay `use` any more (nothing, or less than the quantity, is left). */
function runOut(resources: { key: string; used: number; max: number }[], use: UseCode): boolean {
  const found = findResource(resources, use);
  return !!found && found.used + use.quantity > found.max;
}

/** Whether `use` is used up on a sheet (resources and slots only; the turn lives in an initiative). */
export const spentOnSheet = (sheet: StatSheet, use: UseCode): boolean =>
  use.kind !== 'turn' && runOut(sheetResources(sheet), use);

/** Whether the action of the turn is already used for the participant that follows `sheetPath`. */
export function turnSpent(init: Initiative, sheetPath: string, turn: TurnKind): boolean {
  const linked = init.participants.filter((p) => p.statSheet === sheetPath);
  const active = activeParticipant(init);
  const target = linked.find((p) => p.id === active?.id) ?? linked[0];
  return !!target?.turnUsed?.[turn];
}

/** Whether `use` is used up for a participant or party member: the action of the turn, or the resource or slot. */
export function spentForParticipant(p: Participant, sheet: StatSheet | undefined, use: UseCode): boolean {
  if (use.kind === 'turn') return !!p.turnUsed?.[use.turn];
  return runOut(participantResources(p, sheet), use);
}
