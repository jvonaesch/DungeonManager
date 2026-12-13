import type { ListedSpell, SpellList, SpellLists } from '../../types/spellLists';
import type { LibrarySpell } from '../library/spellLibrary';
import { newId } from '../tables/tableEdits';

/**
 * Changes to a spell lists file: adding, moving and removing lists and spells. Every function returns a new file and
 * leaves the old one alone. Mirrors tables/tableEdits.ts. See docs/ui/Spell Lists View.md
 */

/** Drag data of a list card (JSON `{ file, list }`), for reordering and moving into other spell lists files. */
export const LIST_DRAG_TYPE = 'application/x-dungeon-manager-spell-list';

/** Drag data of a spell (JSON `{ file, list, spell }`), for reordering, moving into other lists and onto stat sheets. */
export const SPELL_DRAG_TYPE = 'application/x-dungeon-manager-spell';

const allSpellIds = (file: SpellLists) => file.lists.flatMap((l) => l.spells.map((s) => s.id));

export function newList(file: SpellLists, name = ''): SpellList {
  return {
    id: newId(
      'list',
      file.lists.map((l) => l.id),
    ),
    name,
    spells: [],
  };
}

export function addList(file: SpellLists, list: SpellList = newList(file)): SpellLists {
  return { ...file, lists: [...file.lists, list] };
}

/** A copy of a list from another file (or a library), with fresh ids so they stay unique in this file. */
export function copyList(file: SpellLists, list: SpellList): SpellList {
  const taken = allSpellIds(file);
  return {
    ...list,
    id: newList(file).id,
    spells: list.spells.map((s) => {
      const id = newId('spell', taken);
      taken.push(id);
      return { ...s, id };
    }),
  };
}

export function updateList(file: SpellLists, id: string, patch: Partial<SpellList>): SpellLists {
  return { ...file, lists: file.lists.map((l) => (l.id === id ? { ...l, ...patch } : l)) };
}

export function removeList(file: SpellLists, id: string): SpellLists {
  return { ...file, lists: file.lists.filter((l) => l.id !== id) };
}

/** Moves a list to `index` (in the lists without it), clamped. */
export function moveList(file: SpellLists, id: string, index: number): SpellLists {
  const list = file.lists.find((l) => l.id === id);
  if (!list) return file;
  const rest = file.lists.filter((l) => l.id !== id);
  const at = Math.max(0, Math.min(rest.length, index));
  return { ...file, lists: [...rest.slice(0, at), list, ...rest.slice(at)] };
}

/** Moves a dragged list before or after another list of the same file. */
export function dropList(file: SpellLists, id: string, onto: string, after: boolean): SpellLists {
  if (id === onto) return file;
  const rest = file.lists.filter((l) => l.id !== id);
  const target = rest.findIndex((l) => l.id === onto);
  if (target < 0) return file;
  return moveList(file, id, target + (after ? 1 : 0));
}

/** Swaps two lists (a card dropped onto the middle of another card). */
export function swapLists(file: SpellLists, a: string, b: string): SpellLists {
  const i = file.lists.findIndex((l) => l.id === a);
  const j = file.lists.findIndex((l) => l.id === b);
  if (i < 0 || j < 0 || i === j) return file;
  const lists = [...file.lists];
  [lists[i], lists[j]] = [lists[j], lists[i]];
  return { ...file, lists };
}

/** A library spell (or any spell without id) as a spell of `file`, with an id that is unique there. */
export function listedSpell(file: SpellLists, spell: LibrarySpell | ListedSpell): ListedSpell {
  const { id: _id, ...rest } = spell as ListedSpell;
  void _id;
  return { ...rest, id: newId('spell', allSpellIds(file)) };
}

/** Inserts spells at `index` of a list (0 = first, `spells.length` = bottom); ids already taken in the file are replaced. */
export function insertSpells(file: SpellLists, listId: string, spells: ListedSpell[], index?: number): SpellLists {
  const taken = allSpellIds(file);
  const added = spells.map((s) => {
    const id = !s.id || taken.includes(s.id) ? newId('spell', taken) : s.id;
    taken.push(id);
    return { ...s, id };
  });
  return {
    ...file,
    lists: file.lists.map((l) => {
      if (l.id !== listId) return l;
      const at = Math.max(0, Math.min(l.spells.length, index ?? l.spells.length));
      return { ...l, spells: [...l.spells.slice(0, at), ...added, ...l.spells.slice(at)] };
    }),
  };
}

/** Inserts an empty level 1 spell at `index`. Returns its id too. */
export function addSpell(file: SpellLists, listId: string, index?: number): { file: SpellLists; spellId: string } {
  const spell: ListedSpell = { id: newId('spell', allSpellIds(file)), name: '', level: 1 };
  return { file: insertSpells(file, listId, [spell], index), spellId: spell.id };
}

export function updateSpell(
  file: SpellLists,
  listId: string,
  spellId: string,
  patch: Partial<ListedSpell>,
): SpellLists {
  return {
    ...file,
    lists: file.lists.map((l) =>
      l.id === listId ? { ...l, spells: l.spells.map((s) => (s.id === spellId ? { ...s, ...patch } : s)) } : l,
    ),
  };
}

export function removeSpell(file: SpellLists, listId: string, spellId: string): SpellLists {
  return {
    ...file,
    lists: file.lists.map((l) => (l.id === listId ? { ...l, spells: l.spells.filter((s) => s.id !== spellId) } : l)),
  };
}

/** Moves a spell up (-1) or down (+1) within its list. */
export function moveSpell(file: SpellLists, listId: string, spellId: string, by: -1 | 1): SpellLists {
  return {
    ...file,
    lists: file.lists.map((l) => {
      if (l.id !== listId) return l;
      const from = l.spells.findIndex((s) => s.id === spellId);
      const to = from + by;
      if (from < 0 || to < 0 || to >= l.spells.length) return l;
      const spells = [...l.spells];
      [spells[from], spells[to]] = [spells[to], spells[from]];
      return { ...l, spells };
    }),
  };
}

/** Moves a spell to gap `index` of a list of the same file (also from another list), counted as shown. */
export function placeSpell(file: SpellLists, spellId: string, listId: string, index: number): SpellLists {
  const from = file.lists.find((l) => l.spells.some((s) => s.id === spellId));
  const target = file.lists.find((l) => l.id === listId);
  if (!from || !target) return file;
  const spell = from.spells.find((s) => s.id === spellId)!;
  const current = target.spells.findIndex((s) => s.id === spellId);
  let at = Math.max(0, Math.min(target.spells.length, index));
  if (current >= 0 && current < at) at -= 1;
  if (current === at) return file;
  return {
    ...file,
    lists: file.lists.map((l) => {
      const spells = l.spells.filter((s) => s.id !== spellId);
      if (l.id === listId) return { ...l, spells: [...spells.slice(0, at), spell, ...spells.slice(at)] };
      return l.id === from.id ? { ...l, spells } : l;
    }),
  };
}

/** Swaps two spells of a file, also across lists. */
export function swapSpells(file: SpellLists, a: string, b: string): SpellLists {
  if (a === b) return file;
  const all = file.lists.flatMap((l) => l.spells);
  const first = all.find((s) => s.id === a);
  const second = all.find((s) => s.id === b);
  if (!first || !second) return file;
  return {
    ...file,
    lists: file.lists.map((l) => ({
      ...l,
      spells: l.spells.map((s) => (s.id === a ? second : s.id === b ? first : s)),
    })),
  };
}

/** Reads the drag data of a list card, or null when it is not one. */
export function readListDrag(text: string): { file: string; list: SpellList } | null {
  try {
    const data = JSON.parse(text) as { file?: unknown; list?: SpellList };
    if (typeof data.file !== 'string' || !data.list || !Array.isArray(data.list.spells)) return null;
    return { file: data.file, list: data.list };
  } catch {
    return null;
  }
}

/** Reads the drag data of a spell, or null when it is not one. */
export function readSpellDrag(text: string): { file: string; list: string; spell: ListedSpell } | null {
  try {
    const data = JSON.parse(text) as { file?: unknown; list?: unknown; spell?: ListedSpell };
    if (typeof data.file !== 'string' || typeof data.list !== 'string') return null;
    if (!data.spell || typeof data.spell.id !== 'string' || typeof data.spell.name !== 'string') return null;
    return { file: data.file, list: data.list, spell: data.spell };
  } catch {
    return null;
  }
}

/** Spells dropped into another spell lists file leave the file they came from when the drag ends (moved, not copied). */
const spellsMovedOut = new Set<string>();
export function markSpellMovedOut(file: string, spellId: string) {
  spellsMovedOut.add(`${file}\n${spellId}`);
}
export function takeSpellMovedOut(file: string, spellId: string): boolean {
  return spellsMovedOut.delete(`${file}\n${spellId}`);
}

/** Lists dropped into another spell lists file: keyed by `file` and list id. */
const listsMovedOut = new Set<string>();
export function markListMovedOut(file: string, listId: string) {
  listsMovedOut.add(`${file}\n${listId}`);
}
export function takeListMovedOut(file: string, listId: string): boolean {
  return listsMovedOut.delete(`${file}\n${listId}`);
}
