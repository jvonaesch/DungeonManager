import type { DragEvent } from 'react';
import { FEATURE_DRAG_TYPE, ITEM_DRAG_TYPE } from '../cards/cardEdits';
import { SPELL_DRAG_TYPE } from '../spell-list/spellListEdits';
import { TABLE_DRAG_TYPE } from '../tables/tableEdits';
import type { LibraryKind } from './libraryPicker';
import {
  LIBRARY_ENTRY_DRAG_TYPE,
  LIBRARY_SHEET_DRAG_TYPE,
  libraryEntryDragJson,
  type LibraryFileKind,
} from './libraryFiles';

/**
 * Dragging entries out of the library (library tab). An entry is dragged like the same thing from a card index, so
 * every place that takes those takes it: features, spells and items go into card indexes, stat sheets and spell lists
 * as copies, tables into card indexes and tables files. Items and stat sheets are also dragged as a
 * {@link LIBRARY_ENTRY_DRAG_TYPE}, which the sidebar file tree turns into a file (see libraryFiles.ts). The drag data
 * names no file (`file` is empty), which receivers read as "from the library": nothing is moved out of it, and no link
 * to a file is made. See docs/ui/Library.md#Dragging entries
 */

/** The `file` of drag data that comes from the library. */
export const LIBRARY_DRAG_FILE = '';

/** What an entry of a kind is dragged as; `null` for kinds that can't be dropped anywhere. */
export function libraryDragData(kind: LibraryKind, entry: { name: string }): { type: string; json: string } | null {
  const file = LIBRARY_DRAG_FILE;
  switch (kind) {
    case 'features':
      return { type: FEATURE_DRAG_TYPE, json: JSON.stringify({ file, feature: entry }) };
    case 'items':
      return { type: ITEM_DRAG_TYPE, json: JSON.stringify({ file, item: { quantity: 1, ...entry } }) };
    case 'spells':
      return {
        type: SPELL_DRAG_TYPE,
        json: JSON.stringify({ file, spell: { ...entry, id: `library-${entry.name}` } }),
      };
    case 'tables': {
      const table = entry as { rows?: { text: string }[] };
      const rows = (table.rows ?? []).map((r, i) => ({ id: `row-${i}`, text: r.text }));
      return {
        type: TABLE_DRAG_TYPE,
        json: JSON.stringify({ file, table: { ...entry, id: `library-${entry.name}`, rows } }),
      };
    }
    case 'sheets':
      return null;
  }
}

/** Everything a drag of an entry carries: its own type (if any) and, for kinds with a file type, the file type. */
export function libraryDragEntries(kind: LibraryKind, entry: { name: string }): { type: string; json: string }[] {
  const own = libraryDragData(kind, entry);
  const file =
    kind === 'items' || kind === 'sheets'
      ? [{ type: LIBRARY_ENTRY_DRAG_TYPE, json: libraryEntryDragJson(kind as LibraryFileKind, entry) }]
      : [];
  const sheet = kind === 'sheets' ? [{ type: LIBRARY_SHEET_DRAG_TYPE, json: JSON.stringify(entry) }] : [];
  return [...(own ? [own] : []), ...file, ...sheet];
}

/** Props that make a list entry draggable, or none when its kind can't be dropped anywhere. */
export function libraryDragProps(kind: LibraryKind, entry: { name: string }) {
  const data = libraryDragEntries(kind, entry);
  if (!data.length) return {};
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      for (const d of data) e.dataTransfer.setData(d.type, d.json);
      e.dataTransfer.effectAllowed = 'copy';
    },
  };
}
