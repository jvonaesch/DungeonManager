import type { Initiative, Participant } from '../../types/initiative';
import { partyMemberSchema, type Party, type PartyMember } from '../../types/party';
import type { StatSheet } from '../../types/statSheet';
import { abilityModifier } from '../stat-sheet/abilities';
import type { HitDiceSpent } from '../stat-sheet/hitDice';
import { restLabel, restMessage, restSheet, type RestKind } from '../stat-sheet/rest';
import { gameSystemNow } from '../../systems/campaignSystem';
import { sheetResources, sheetWithResourceUsed } from '../initiative/resources';
import { uniqueId, uniqueName } from '../initiative/turnOrder';

/**
 * Party members: adding, copying, moving and resting them, and turning them into initiative participants.
 * See docs/ui/Party View.md
 */

/** Drag data of a single member dragged out of a party view: `{ party, member }` as JSON. */
export const MEMBER_DRAG_TYPE = 'application/x-dungeon-manager-party-member';

export interface MemberDrag {
  /** The party file the member was dragged from. */
  party: string;
  member: PartyMember;
}

export function readMemberDrag(data: string): MemberDrag | null {
  try {
    const parsed = JSON.parse(data) as { party?: unknown; member?: unknown };
    const member = partyMemberSchema.safeParse(parsed.member);
    return typeof parsed.party === 'string' && member.success ? { party: parsed.party, member: member.data } : null;
  } catch {
    return null;
  }
}

/** A member as an initiative participant, so the initiative helpers (live values, resources) work for it. */
export const memberAsParticipant = (m: PartyMember): Participant => ({ ...m, initiative: null });

/**
 * A member from a stat sheet: characters are linked and synced with the sheet; creatures are copies that take the
 * sheet's full hit points and track their own.
 */
export function memberFromSheet(path: string, sheet: StatSheet): PartyMember {
  const sync = sheet.kind === 'character';
  return {
    id: path,
    name: sheet.name.trim() || 'Unnamed',
    statSheet: path,
    sync,
    hp: sync ? { ...sheet.hitPoints } : { current: sheet.hitPoints.max, max: sheet.hitPoints.max, temp: 0 },
    statusEffects: sync ? [...sheet.statusEffects] : [],
    concentration: sync ? sheet.concentration : null,
  };
}

/**
 * Members copied from a sheet that is not saved in the campaign (an SRD creature): no link, the sheet's AC and full
 * hit points. A character gives one member, a creature `count` (numbered by `addMembers()`).
 */
export function membersFromTemplate(sheet: StatSheet, count = 1): PartyMember[] {
  const n = sheet.kind === 'character' ? 1 : Math.max(1, count);
  return Array.from({ length: n }, () => ({
    id: 'member',
    name: sheet.name.trim() || 'Unnamed',
    armorClass: sheet.armorClass,
    hp: { current: sheet.hitPoints.max, max: sheet.hitPoints.max, temp: 0 },
    statusEffects: [],
    concentration: null,
  }));
}

/** A member without a stat sheet. */
export function adHocMember(name: string): PartyMember {
  return {
    id: 'member',
    name: name.trim() || 'Member',
    hp: { current: 10, max: 10, temp: 0 },
    statusEffects: [],
    concentration: null,
  };
}

/**
 * The party with members added at the end. Members synced with a sheet the party already syncs with are skipped;
 * the others get a name and id not taken yet ("Goblin 2").
 */
export function addMembers(party: Party, added: PartyMember[]): Party {
  const members = [...party.members];
  for (const member of added) {
    if (member.sync && member.statSheet && members.some((m) => m.sync && m.statSheet === member.statSheet)) continue;
    const name = uniqueName(
      member.name,
      members.map((m) => m.name),
    );
    members.push({
      ...member,
      name,
      id: uniqueId(
        name,
        members.map((m) => m.id),
      ),
    });
  }
  return members.length === party.members.length ? party : { ...party, members };
}

/** Moves a member to another place (`to` counts in the list without the member). */
export function moveMember(party: Party, id: string, to: number): Party {
  const from = party.members.findIndex((m) => m.id === id);
  if (from < 0) return party;
  const members = party.members.filter((m) => m.id !== id);
  const index = Math.max(0, Math.min(members.length, to));
  if (index === from) return party;
  members.splice(index, 0, party.members[from]);
  return { ...party, members };
}

/** The party with two members' places swapped (dropping a member card on the middle of another). */
export function swapMembers(party: Party, a: string, b: string): Party {
  const i = party.members.findIndex((m) => m.id === a);
  const j = party.members.findIndex((m) => m.id === b);
  if (i < 0 || j < 0 || i === j) return party;
  const members = [...party.members];
  [members[i], members[j]] = [members[j], members[i]];
  return { ...party, members };
}

/** A member as a new initiative participant (unique name and id; the sheet's Dex for ties and rolls). */
export function participantFromMember(init: Initiative, member: PartyMember, sheet?: StatSheet): Participant {
  const name = uniqueName(
    member.name,
    init.participants.map((p) => p.name),
  );
  return {
    ...member,
    id: uniqueId(
      name,
      init.participants.map((p) => p.id),
    ),
    name,
    initiative: null,
    ...(sheet ? { dexModifier: abilityModifier(sheet.abilities.dex) } : {}),
  };
}

/**
 * Rests the members: synced members rest their sheet; copies and ad-hoc members rest their own hit points and
 * resources (a copy's sheet tells which resources recharge). Returns the changed sheets and members and one message.
 */
export function restMembers(
  party: Party,
  sheets: Record<string, StatSheet | undefined>,
  kind: RestKind,
  /** Hit dice already rolled in the short rest popup, by member id (synced members only): their sheets are healed already. */
  spent: Record<string, HitDiceSpent> = {},
): { sheets: { path: string; sheet: StatSheet }[]; party: Party; message: string } {
  const changedSheets: { path: string; sheet: StatSheet }[] = [];
  const parts: string[] = [];
  const members = party.members.map((m) => {
    const sheet = m.statSheet ? sheets[m.statSheet] : undefined;
    if (m.sync && sheet && m.statSheet) {
      const rolled = spent[m.id];
      const result = restSheet(rolled?.sheet ?? sheet, kind, gameSystemNow());
      if (result.sheet !== sheet) changedSheets.push({ path: m.statSheet, sheet: result.sheet });
      const what = [
        ...(rolled?.rolls.length ? [`${rolled.rolls.length} hit dice spent, +${rolled.healed} HP`] : []),
        ...result.restored,
      ];
      if (what.length) parts.push(`${sheet.name.trim() || m.name} (${what.join(', ')})`);
      return m;
    }
    // A copy rests like a sheet holding its own values.
    const base: StatSheet = sheet ?? ({ hitPoints: m.hp } as StatSheet);
    let own: StatSheet = { ...base, hitPoints: m.hp };
    if (sheet)
      for (const r of sheetResources(sheet)) own = sheetWithResourceUsed(own, r.key, m.resourcesUsed?.[r.key] ?? 0);
    const result = restSheet(own, kind, gameSystemNow());
    if (result.sheet === own) return m;
    if (result.restored.length) parts.push(`${m.name} (${result.restored.join(', ')})`);
    const used = Object.fromEntries(
      (sheet ? sheetResources(result.sheet) : []).filter((r) => r.used > 0).map((r) => [r.key, r.used]),
    );
    const next: PartyMember = { ...m, hp: result.sheet.hitPoints };
    if (Object.keys(used).length) next.resourcesUsed = used;
    else delete next.resourcesUsed;
    return next;
  });
  const changed = members.some((m, i) => m !== party.members[i]);
  return {
    sheets: changedSheets,
    party: changed ? { ...party, members } : party,
    message: parts.length
      ? `${restLabel(kind, gameSystemNow())}: ${parts.join('; ')}.`
      : restMessage(kind, [], undefined, gameSystemNow()),
  };
}
