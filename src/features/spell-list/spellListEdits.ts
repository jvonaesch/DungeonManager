import { libraryFallback } from '../library/libraryRef';
import type { ListedSpell, SpellList } from '../../types/spellList';
import type { Spell, SpellLink } from '../../types/statSheet';
import type { LibrarySpell } from '../library/spellLibrary';
import { newId } from '../tables/tableEdits';

/**
 * Changes to a spell list file: adding, moving and removing spell cards. Every function returns a new file and leaves
 * the old one alone. Mirrors the table functions of tables/tableEdits.ts. See docs/ui/Spell List View.md
 */

/** Drag data of a spell card (JSON `{ file, spell }`), for reordering, moving into other spell list and onto stat sheets. */
export const SPELL_DRAG_TYPE = 'application/x-dungeon-manager-spell';

const ids = (file: SpellList) => file.spells.map((s) => s.id);

export function newSpell(file: SpellList): ListedSpell {
  return { id: newId('spell', ids(file)), name: '', level: 1 };
}

export function addSpell(file: SpellList, spell: ListedSpell = newSpell(file), index?: number): SpellList {
  const at = Math.max(0, Math.min(file.spells.length, index ?? file.spells.length));
  return { ...file, spells: [...file.spells.slice(0, at), spell, ...file.spells.slice(at)] };
}

/** A spell from a library, another file or a stat sheet as a card of `file`: a fresh id, no `prepared`, no link to a list. */
export function listedSpell(file: SpellList, spell: LibrarySpell | ListedSpell | Spell): ListedSpell {
  const { id: _id, prepared: _prepared, link, ...rest } = spell as ListedSpell;
  void _id;
  void _prepared;
  // Only a link to a library stays valid in another file.
  return { ...rest, ...(link?.library || link?.global ? { link } : {}), id: newId('spell', ids(file)) };
}

export function updateSpell(file: SpellList, id: string, patch: Partial<ListedSpell>): SpellList {
  return { ...file, spells: file.spells.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
}

export function removeSpell(file: SpellList, id: string): SpellList {
  return { ...file, spells: file.spells.filter((s) => s.id !== id) };
}

/** Moves a spell to `index` (in the list without it), clamped. */
export function moveSpell(file: SpellList, id: string, index: number): SpellList {
  const spell = file.spells.find((s) => s.id === id);
  if (!spell) return file;
  const rest = file.spells.filter((s) => s.id !== id);
  const at = Math.max(0, Math.min(rest.length, index));
  return { ...file, spells: [...rest.slice(0, at), spell, ...rest.slice(at)] };
}

/** Moves a dragged spell before or after another spell of the same file. */
export function dropSpell(file: SpellList, id: string, onto: string, after: boolean): SpellList {
  if (id === onto) return file;
  const rest = file.spells.filter((s) => s.id !== id);
  const target = rest.findIndex((s) => s.id === onto);
  if (target < 0) return file;
  return moveSpell(file, id, target + (after ? 1 : 0));
}

/** Swaps two spells (a card dropped onto the middle of another card). */
export function swapSpells(file: SpellList, a: string, b: string): SpellList {
  const i = file.spells.findIndex((s) => s.id === a);
  const j = file.spells.findIndex((s) => s.id === b);
  if (i < 0 || j < 0 || i === j) return file;
  const spells = [...file.spells];
  [spells[i], spells[j]] = [spells[j], spells[i]];
  return { ...file, spells };
}

/** Reads the drag data of a spell card, or null when it is not one. */
export function readSpellDrag(text: string): { file: string; spell: ListedSpell } | null {
  try {
    const data = JSON.parse(text) as { file?: unknown; spell?: ListedSpell };
    if (typeof data.file !== 'string' || !data.spell) return null;
    if (typeof data.spell.id !== 'string' || typeof data.spell.name !== 'string') return null;
    return { file: data.file, spell: data.spell };
  } catch {
    return null;
  }
}

/** Spells dropped into another spell list file: the file they came from removes them when the drag ends (moved, not copied). */
const spellsMovedOut = new Set<string>();
export function markSpellMovedOut(file: string, spellId: string) {
  spellsMovedOut.add(`${file}\n${spellId}`);
}
export function takeSpellMovedOut(file: string, spellId: string): boolean {
  return spellsMovedOut.delete(`${file}\n${spellId}`);
}

/** Drag data of a spell of a stat sheet (JSON `{ file, index, spell }`, `spell` as shown), to put it into a list. */
export const SHEET_SPELL_DRAG_TYPE = 'application/x-dungeon-manager-sheet-spell';

/** Reads the drag data of a stat sheet spell, or null when it is not one. */
export function readSheetSpellDrag(text: string): { file: string; index: number; spell: Spell } | null {
  try {
    const data = JSON.parse(text) as { file?: unknown; index?: unknown; spell?: Spell };
    if (typeof data.file !== 'string' || typeof data.index !== 'number') return null;
    if (!data.spell || typeof data.spell.name !== 'string' || typeof data.spell.level !== 'number') return null;
    return { file: data.file, index: data.index, spell: data.spell };
  } catch {
    return null;
  }
}

/**
 * A sheet spell dropped into a list becomes a spell of the list, and the sheet's spell is linked to it when the drag
 * ends (the sheet does that, see `takeSheetSpellLink`). Keyed by the sheet's path and the spell's index.
 */
const sheetLinks = new Map<string, SpellLink>();
export function markSheetSpellLink(file: string, index: number, link: SpellLink) {
  sheetLinks.set(`${file}\n${index}`, link);
}
export function takeSheetSpellLink(file: string, index: number): SpellLink | null {
  const key = `${file}\n${index}`;
  const link = sheetLinks.get(key) ?? null;
  sheetLinks.delete(key);
  return link;
}

/** What a spell of a list becomes on a stat sheet: its content, linked to the list spell. */
export function spellForSheet(spell: ListedSpell, listFile: string, sync = true): Spell {
  const { id, prepared: _prepared, link: _link, ...rest } = spell;
  void _prepared;
  // A list spell that follows a library spell passes the library on, so the sheet falls back to it (see Library Links).
  return { ...rest, link: { file: listFile, spell: id, ...libraryFallback(_link), ...(sync ? { sync: true } : {}) } };
}
