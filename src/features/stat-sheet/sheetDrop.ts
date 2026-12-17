import type { Attack, EquipmentItem, Feature, Spell, StatSheet } from '../../types/statSheet';
import { FEATURE_DRAG_TYPE, ITEM_DRAG_TYPE } from '../cards/cardEdits';
import { SPELL_DRAG_TYPE } from '../spell-list/spellListEdits';
import { ATTACK_DRAG_TYPE, insertAttack } from './attackDrag';
import { TAG_DRAG_TYPE, dropTag, type TagDrag } from './tagDrag';

/**
 * What a stat sheet takes when something is dropped on it as a whole (its body, or its file in the sidebar) instead of
 * on one of its sections: each kind of element has its section. See docs/ui/Drag and Drop.md
 */

/** The kinds of element a stat sheet holds, by what is dragged. */
export type SheetKind = 'feature' | 'item' | 'spell' | 'attack' | 'tag';

const TYPES: [string, SheetKind][] = [
  [FEATURE_DRAG_TYPE, 'feature'],
  [ITEM_DRAG_TYPE, 'item'],
  [SPELL_DRAG_TYPE, 'spell'],
  [ATTACK_DRAG_TYPE, 'attack'],
  [TAG_DRAG_TYPE, 'tag'],
];

/** The kinds of element a drag carries that a stat sheet has a section for. */
export const sheetKinds = (types: readonly string[]): SheetKind[] =>
  TYPES.filter(([type]) => types.includes(type)).map(([, kind]) => kind);

/**
 * The sections (`data-accepts` of a card of the sheet) that take a kind. An item also goes into the attacks (as an
 * attack), but its own section is the equipment: dropped on the body it lands there, both are outlined.
 */
export const SECTION_KINDS: Record<SheetKind, string[]> = {
  feature: ['feature'],
  item: ['item'],
  spell: ['spell'],
  attack: ['attack'],
  tag: ['tag'],
};

/** The things dropped on a sheet as a whole. */
export interface SheetThings {
  features: Feature[];
  items: EquipmentItem[];
  spells: Spell[];
  attacks: Attack[];
  tags: TagDrag[];
}

export const noSheetThings = (): SheetThings => ({ features: [], items: [], spells: [], attacks: [], tags: [] });

/** A stat sheet with the dropped things added to its sections (copies; links to a library are kept). */
export function addThingsToSheet(sheet: StatSheet, things: Partial<SheetThings>, file = ''): StatSheet {
  const next: StatSheet = { ...sheet };
  if (things.features?.length) next.features = mergeLinked(sheet.features, things.features);
  if (things.items?.length)
    next.equipment = mergeLinked(
      sheet.equipment ?? [],
      things.items.map((i) => ({ ...i, quantity: i.quantity ?? 1 })),
      keepQuantity,
    );
  if (things.spells?.length) {
    const spells = things.spells.map(({ id: _id, prepared: _prepared, ...rest }: Spell & { id?: string }) => {
      void _id;
      void _prepared;
      return rest as Spell;
    });
    next.spellcasting = {
      ...(sheet.spellcasting ?? { ability: 'int', slots: [], spells: [] }),
      spells: mergeLinked(sheet.spellcasting?.spells ?? [], spells, keepPrepared),
    } as StatSheet['spellcasting'];
  }
  if (things.attacks?.length) {
    let attacks = sheet.attacks;
    for (const a of things.attacks) attacks = insertAttack(attacks, attacks.length, a);
    next.attacks = attacks;
  }
  for (const tag of things.tags ?? []) {
    // Proficiencies & languages are the one list of chips; others (status effects) are not dropped on a sheet.
    if (tag.label !== 'Proficiencies') continue;
    const list = dropTag(next.proficiencies, next.proficiencies.length - 1, tag, file);
    if (list) next.proficiencies = list;
  }
  return next;
}

/**
 * `added` appended to `list`, except that a linked newcomer takes the place of an own (unlinked) entry of exactly the
 * same name (case ignored): dropping a library entry on a thing it is named after links that thing instead of adding a
 * duplicate. `keep` carries the own state of the replaced entry over (quantity, prepared…).
 * See docs/ui/Drag and Drop.md#Same name
 */
export function mergeLinked<T extends { name: string; link?: unknown }>(
  list: readonly T[],
  added: readonly T[],
  keep: (existing: T, incoming: T) => T = (_existing, incoming) => incoming,
): T[] {
  const key = (name: string) => name.trim().toLocaleLowerCase();
  const result = [...list];
  for (const incoming of added) {
    const at =
      incoming.link && incoming.name.trim()
        ? result.findIndex((e) => !e.link && key(e.name) === key(incoming.name))
        : -1;
    if (at >= 0) result[at] = keep(result[at], incoming);
    else result.push(incoming);
  }
  return result;
}

/** Keeps the quantity of the replaced item. */
export const keepQuantity = (existing: EquipmentItem, incoming: EquipmentItem): EquipmentItem => ({
  ...incoming,
  quantity: existing.quantity ?? incoming.quantity,
});

/** Keeps the prepared state of the replaced spell. */
export const keepPrepared = (existing: Spell, incoming: Spell): Spell =>
  existing.prepared === undefined ? incoming : { ...incoming, prepared: existing.prepared };

/** Like `mergeLinked` for one newcomer that is dropped between the rows, at `at` (a same-named own entry is linked in place). */
export function insertLinked<T extends { name: string; link?: unknown }>(
  list: readonly T[],
  added: T,
  at: number,
  keep?: (existing: T, incoming: T) => T,
): T[] {
  const merged = mergeLinked(list, [added], keep);
  if (merged.length === list.length) return merged;
  const result = [...list];
  result.splice(Math.max(0, Math.min(list.length, at)), 0, added);
  return result;
}

/** A stat sheet with one dropped thing inserted at `at` of the list of its kind (see `insertLinked`). */
export function insertThingIntoSheet(
  sheet: StatSheet,
  made: { feature?: Feature; item?: EquipmentItem; spell?: Spell },
  at: number,
): StatSheet {
  if (made.feature) return { ...sheet, features: insertLinked(sheet.features, made.feature, at) };
  if (made.item)
    return {
      ...sheet,
      equipment: insertLinked(
        sheet.equipment ?? [],
        { ...made.item, quantity: made.item.quantity ?? 1 },
        at,
        keepQuantity,
      ),
    };
  if (made.spell) {
    const { id: _id, prepared: _prepared, ...rest } = made.spell as Spell & { id?: string };
    void _id;
    void _prepared;
    const base = sheet.spellcasting ?? { ability: 'int', slots: [], spells: [] };
    return {
      ...sheet,
      spellcasting: {
        ...base,
        spells: insertLinked(base.spells, rest as Spell, at, keepPrepared),
      } as StatSheet['spellcasting'],
    };
  }
  return sheet;
}
