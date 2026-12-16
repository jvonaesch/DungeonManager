import { itemStats } from '../items/itemFields';
import { newItemFile, type ItemFile } from '../../types/item';
import { statSheetSchema, type StatSheet } from '../../types/statSheet';
import type { DataFile } from '../../types/dataFile';
import { useCampaign } from '../campaign/campaignStore';
import type { LibraryKind } from './libraryPicker';

/**
 * Library entries that are a file of their own, items and stat sheets, are dragged with this extra type as well, so
 * they can be dropped into the sidebar file tree, where they become an item file or a stat sheet (other kinds are
 * only cards of a file, and have no file in the tree). Stat sheets also carry {@link LIBRARY_SHEET_DRAG_TYPE}, which
 * initiative and party rows take. See docs/ui/Library.md#Dragging entries
 */
export const LIBRARY_ENTRY_DRAG_TYPE = 'application/x-dungeon-manager-library-entry';

/** Drag data of a library stat sheet (the sheet itself as JSON), taken by initiatives and parties. */
export const LIBRARY_SHEET_DRAG_TYPE = 'application/x-dungeon-manager-library-sheet';

/** The kinds that become a file of their own. The others are cards of a file (features, spells, tables). */
export type LibraryFileKind = Extract<LibraryKind, 'items' | 'sheets'>;

/** Drag data of a library entry (JSON `{ kind, entry }`). */
export function libraryEntryDragJson(kind: LibraryFileKind, entry: unknown): string {
  return JSON.stringify({ kind, entry });
}

/** Reads the drag data of a library entry, or null when it is not one. */
export function readLibraryEntryDrag(text: string): { kind: LibraryFileKind; entry: Record<string, unknown> } | null {
  try {
    const data = JSON.parse(text) as { kind?: unknown; entry?: Record<string, unknown> };
    if (!['items', 'sheets'].includes(data.kind as string)) return null;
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
      const stats = itemStats(drag.entry as Partial<ItemFile>);
      const data: ItemFile = {
        ...newItemFile(name),
        ...(notes ? { notes } : {}),
        ...(contents?.length ? { contents } : {}),
        ...stats,
      };
      return { name, data };
    }
    case 'sheets': {
      const parsed = statSheetSchema.safeParse({ type: 'statSheet', version: 1, ...drag.entry });
      return parsed.success ? { name, data: parsed.data as StatSheet } : null;
    }
  }
}

/** Creates the file a dragged library entry becomes in `folder` ('' is the campaign root). Returns its path. */
export async function createFileFromLibraryDrag(folder: string, text: string): Promise<string | null> {
  const drag = readLibraryEntryDrag(text);
  const file = drag && fileFromLibraryEntry(drag);
  if (!file) return null;
  return useCampaign.getState().createFileWith(folder, file.name, file.data);
}

/** Reads a dragged library stat sheet (see {@link LIBRARY_SHEET_DRAG_TYPE}), or null when it is not a valid one. */
export function readLibrarySheetDrag(text: string): StatSheet | null {
  const drag = readLibraryEntryDrag(libraryEntryDragJson('sheets', safeParse(text)));
  const file = drag && fileFromLibraryEntry(drag);
  return file ? (file.data as StatSheet) : null;
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
