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
  if (things.features?.length) next.features = [...sheet.features, ...things.features];
  if (things.items?.length)
    next.equipment = [...(sheet.equipment ?? []), ...things.items.map((i) => ({ ...i, quantity: i.quantity ?? 1 }))];
  if (things.spells?.length) {
    const spells = things.spells.map(({ id: _id, prepared: _prepared, ...rest }: Spell & { id?: string }) => {
      void _id;
      void _prepared;
      return rest as Spell;
    });
    next.spellcasting = {
      ...(sheet.spellcasting ?? { ability: 'int', slots: [], spells: [] }),
      spells: [...(sheet.spellcasting?.spells ?? []), ...spells],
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
