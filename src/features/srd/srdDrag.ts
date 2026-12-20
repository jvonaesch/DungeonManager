import type { DragEvent } from 'react';
import { FEATURE_DRAG_TYPE, ITEM_DRAG_TYPE } from '../cards/cardEdits';
import { SPELL_DRAG_TYPE } from '../spell-list/spellListEdits';
import type { SrdEntry } from './SrdSearch';
import { pickedItem } from './equipmentPicker';
import { LIBRARY_ENTRY_DRAG_TYPE, LIBRARY_SHEET_DRAG_TYPE, libraryEntryDragJson } from '../library/libraryFiles';
import type { StatSheet } from '../../types/statSheet';

/**
 * Dragging results of the SRD search. A result is dragged as an {@link SRD_DRAG_TYPE} (JSON `{ kind, entry }`), which a
 * card index answers with the "what should this become" popup (see srdDrop.ts), and, for features, spells and
 * equipment, also as the same entry from the library (see library/libraryDrag.ts), so every other place that takes
 * those (stat sheets, spell lists) copies it right away. Creatures have only the SRD type.
 * See docs/ui/SRD Import.md#Dragging
 */
export const SRD_DRAG_TYPE = 'application/x-dungeon-manager-srd';

/** Reads the drag data of an SRD result, or null when it is not one. */
export function readSrdDrag(text: string): SrdEntry | null {
  try {
    const data = JSON.parse(text) as { kind?: unknown; entry?: { name?: unknown; sheet?: { name?: unknown } } };
    if (!['features', 'spells', 'equipment', 'monsters'].includes(data.kind as string)) return null;
    const named = data.kind === 'monsters' ? data.entry?.sheet?.name : data.entry?.name;
    if (typeof named !== 'string') return null;
    return data as unknown as SrdEntry;
  } catch {
    return null;
  }
}

/** Props that make an SRD result draggable. */
export function srdDragProps(item: SrdEntry) {
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      const data = e.dataTransfer;
      data.setData(SRD_DRAG_TYPE, JSON.stringify({ kind: item.kind, entry: item.entry }));
      // The library's own types ("from the library", no file) for places that copy things right away.
      const file = '';
      if (item.kind === 'features') data.setData(FEATURE_DRAG_TYPE, JSON.stringify({ file, feature: item.entry }));
      if (item.kind === 'spells') {
        const spell = { ...item.entry, id: `srd-${item.entry.name}` };
        data.setData(SPELL_DRAG_TYPE, JSON.stringify({ file, spell }));
      }
      if (item.kind === 'equipment') {
        // The same import as every other way in: the prose stays in the notes (see `pickedItem`).
        data.setData(ITEM_DRAG_TYPE, JSON.stringify({ file, item: pickedItem(item.entry) }));
      }
      // Dropped on the file tree they become a local file that is not linked to anything (no scope): an item file for
      // equipment, a spell list for a spell, a stat sheet for a creature (features have no file type).
      if (item.kind === 'equipment')
        data.setData(LIBRARY_ENTRY_DRAG_TYPE, libraryEntryDragJson('items', pickedItem(item.entry)));
      if (item.kind === 'spells') data.setData(LIBRARY_ENTRY_DRAG_TYPE, libraryEntryDragJson('spells', item.entry));
      if (item.kind === 'monsters')
        data.setData(LIBRARY_ENTRY_DRAG_TYPE, libraryEntryDragJson('sheets', item.entry.sheet));
      data.effectAllowed = 'copy';
    },
  };
}

/**
 * Props that make a creature of a creature source draggable: like an SRD creature (card indexes, the file tree) and, as
 * a stat sheet template, into initiatives and parties (see library/libraryFiles.ts).
 */
export function creatureDragProps(sheet: StatSheet) {
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      const data = e.dataTransfer;
      data.setData(SRD_DRAG_TYPE, JSON.stringify({ kind: 'monsters', entry: { sheet } }));
      data.setData(LIBRARY_ENTRY_DRAG_TYPE, libraryEntryDragJson('sheets', sheet));
      data.setData(LIBRARY_SHEET_DRAG_TYPE, JSON.stringify(sheet));
      data.effectAllowed = 'copy';
    },
  };
}
