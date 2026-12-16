import { itemStats } from '../items/itemFields';
import { globalItemLink, libraryItemLink } from '../items/itemLinks';
import { newItemFile, type ItemFile } from '../../types/item';
import { newSpellList, type ListedSpell } from '../../types/spellList';
import { newTables, type RollTable } from '../../types/tables';
import { globalLink, libraryLink } from '../spell-list/spellLinks';
import { statSheetSchema, type StatSheet } from '../../types/statSheet';
import type { DataFile } from '../../types/dataFile';
import { useCampaign } from '../campaign/campaignStore';
import type { LibraryKind } from './libraryPicker';
import type { LibraryScope } from './libraryStore';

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
export type LibraryFileKind = Extract<LibraryKind, 'items' | 'sheets' | 'spells' | 'tables'>;

/** Drag data of a library entry (JSON `{ kind, entry, scope }`; `scope` names the library it is from). */
export function libraryEntryDragJson(kind: LibraryFileKind, entry: unknown, scope?: LibraryScope): string {
  return JSON.stringify({ kind, entry, scope });
}

/** Reads the drag data of a library entry, or null when it is not one. */
export function readLibraryEntryDrag(text: string): {
  kind: LibraryFileKind;
  entry: Record<string, unknown>;
  scope?: LibraryScope;
} | null {
  try {
    const data = JSON.parse(text) as { kind?: unknown; entry?: Record<string, unknown>; scope?: unknown };
    if (!['items', 'sheets', 'spells', 'tables'].includes(data.kind as string)) return null;
    if (typeof data.entry?.name !== 'string') return null;
    const scope = data.scope === 'global' || data.scope === 'campaign' ? data.scope : undefined;
    return { kind: data.kind as LibraryFileKind, entry: data.entry, ...(scope ? { scope } : {}) };
  } catch {
    return null;
  }
}

/**
 * The name and content of the file a library entry becomes, or null when the entry is not valid for its kind. An item
 * file links to the library entry it is made from (its content stays as a copy too), unless `copy` is set.
 */
export function fileFromLibraryEntry(
  drag: NonNullable<ReturnType<typeof readLibraryEntryDrag>>,
  copy = false,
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
        ...(drag.scope && !copy
          ? { link: drag.scope === 'global' ? globalItemLink(name) : libraryItemLink(name) }
          : {}),
      };
      return { name, data };
    }
    case 'spells': {
      // A spell list file (deprecated, but still a file type) holding the spell, linked to the library entry.
      const spell: ListedSpell = {
        ...(drag.entry as object),
        name,
        id: 'spell-1',
        ...(drag.scope && !copy ? { link: drag.scope === 'global' ? globalLink(name) : libraryLink(name) } : {}),
      } as ListedSpell;
      return { name, data: { ...newSpellList(name), spells: [spell] } };
    }
    case 'tables': {
      // A tables file (deprecated, but still a file type) holding the table. Table files have no links.
      const rows = ((drag.entry.rows as { text?: string }[] | undefined) ?? []).map((r, i) => ({
        id: `row-${i + 1}`,
        text: String(r.text ?? ''),
      }));
      const table = { ...(drag.entry as object), name, id: 'table-1', rows } as RollTable;
      return { name, data: { ...newTables(name), tables: [table] } };
    }
    case 'sheets': {
      const parsed = statSheetSchema.safeParse({ type: 'statSheet', version: 1, ...drag.entry });
      return parsed.success ? { name, data: parsed.data as StatSheet } : null;
    }
  }
}

/** Creates the file a dragged library entry becomes in `folder` ('' is the campaign root); Ctrl / Cmd (`copy`) leaves it unlinked. Returns its path. */
export async function createFileFromLibraryDrag(folder: string, text: string, copy = false): Promise<string | null> {
  const drag = readLibraryEntryDrag(text);
  const file = drag && fileFromLibraryEntry(drag, copy);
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
