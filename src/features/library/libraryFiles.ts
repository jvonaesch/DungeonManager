import { newItemFile, type ItemFile } from '../../types/item';
import { newSpellList } from '../../types/spellList';
import { newTables } from '../../types/tables';
import { statSheetSchema, type StatSheet } from '../../types/statSheet';
import type { DataFile } from '../../types/dataFile';
import { addSpell, listedSpell } from '../spell-list/spellListEdits';
import { addTable, copyTable } from '../tables/tableEdits';
import { useCampaign } from '../campaign/campaignStore';
import type { LibraryKind } from './libraryPicker';

/**
 * Library entries that have a file type of their own (items, stat sheets, random tables, spells) are dragged with this
 * extra type as well, so they can be dropped into the sidebar file tree, where they become a file: an item file, a stat
 * sheet, a tables file with the one table, a spell list with the one spell. See docs/ui/Library.md#Dragging entries
 */
export const LIBRARY_ENTRY_DRAG_TYPE = 'application/x-dungeon-manager-library-entry';

/** The kinds that become a file of their own. Features have no file type (they are cards of a card index). */
export type LibraryFileKind = Exclude<LibraryKind, 'features'>;

/** Drag data of a library entry (JSON `{ kind, entry }`). */
export function libraryEntryDragJson(kind: LibraryFileKind, entry: unknown): string {
  return JSON.stringify({ kind, entry });
}

/** Reads the drag data of a library entry, or null when it is not one. */
export function readLibraryEntryDrag(text: string): { kind: LibraryFileKind; entry: Record<string, unknown> } | null {
  try {
    const data = JSON.parse(text) as { kind?: unknown; entry?: Record<string, unknown> };
    if (!['items', 'spells', 'tables', 'sheets'].includes(data.kind as string)) return null;
    if (typeof data.entry?.name !== 'string') return null;
    return { kind: data.kind as LibraryFileKind, entry: data.entry };
  } catch {
    return null;
  }
}

/** The name and content of the file a library entry becomes, or null when the entry is not valid for its kind. */
export function fileFromLibraryEntry(
  drag: NonNullable<ReturnType<typeof readLibraryEntryDrag>>,
): { name: string; data: DataFile } | null {
  const name = String(drag.entry.name).trim() || 'Untitled';
  switch (drag.kind) {
    case 'items': {
      const { notes, contents } = drag.entry as Partial<ItemFile>;
      const data: ItemFile = {
        ...newItemFile(name),
        ...(notes ? { notes } : {}),
        ...(contents?.length ? { contents } : {}),
      };
      return { name, data };
    }
    case 'sheets': {
      const parsed = statSheetSchema.safeParse({ type: 'statSheet', version: 1, ...drag.entry });
      return parsed.success ? { name, data: parsed.data as StatSheet } : null;
    }
    case 'tables': {
      const empty = newTables(name);
      const rows = ((drag.entry.rows as { text?: string }[] | undefined) ?? []).map((r, i) => ({
        id: `row-${i}`,
        text: r.text ?? '',
      }));
      const table = copyTable(empty, { ...drag.entry, id: 'table', name, rows } as never);
      return { name, data: addTable(empty, table) };
    }
    case 'spells': {
      const empty = newSpellList(name);
      return { name, data: addSpell(empty, listedSpell(empty, drag.entry as never)) };
    }
  }
}

/** Creates the file a dragged library entry becomes in `folder` ('' is the campaign root) and opens nothing. Returns its path. */
export async function createFileFromLibraryDrag(folder: string, text: string): Promise<string | null> {
  const drag = readLibraryEntryDrag(text);
  const file = drag && fileFromLibraryEntry(drag);
  if (!file) return null;
  return useCampaign.getState().createFileWith(folder, file.name, file.data);
}
