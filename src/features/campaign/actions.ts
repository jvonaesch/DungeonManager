import { itemStats } from '../items/itemFields';
import type { MenuEntry } from '../../app/menu/menuStore';
import { findNode, useCampaign } from './campaignStore';
import { topLevel } from './selection';
import { useTreeUi } from './treeUi';
import { basename, dirname, displayName } from './fs/paths';
import { deletePaths } from './deleteHistory';
import { copyItems, cutItems, hasCopied, pasteItems } from './copyPaste';
import type { TreeNode } from './fs/types';
import { useWorkspace } from '../workspace/workspaceStore';
import { openItemLibrary, openSheetLibrary } from '../library/libraryPicker';
import { openSrdEquipment } from '../srd/equipmentPicker';
import { newItemFile, type ItemFile } from '../../types/item';
import type { StatSheet } from '../../types/statSheet';
import { openSrdCreatures } from '../srd/creaturePicker';

/** Shared file actions for the sidebar buttons, the context menu and keyboard shortcuts. */
export function startCreate(
  kind: 'folder' | 'statSheet' | 'initiative' | 'party' | 'tables' | 'spellList' | 'cardIndex' | 'item' | 'text',
  parent = useCampaign.getState().currentFolder(),
  template?: StatSheet | ItemFile,
) {
  if (parent) useCampaign.getState().toggleExpanded(parent, true);
  useTreeUi.getState().setEdit({ mode: 'create', parent, kind, template });
}

/**
 * Picks a stat sheet from the library (the campaign library listed first), then asks for the name of the new file
 * (the sheet's name to start with).
 */
export function startCreateFromLibrary(parent?: string) {
  openSheetLibrary((template) => startCreate('statSheet', parent, template), 'New stat sheet from library', 'campaign');
}

/** Picks an item from the library (the campaign library listed first), then asks for the name of the new item file. */
export function startCreateItemFromLibrary(parent?: string) {
  openItemLibrary(
    (item) =>
      startCreate('item', parent, {
        ...newItemFile(item.name),
        notes: item.notes,
        contents: item.contents,
        ...itemStats(item),
      }),
    'campaign',
  );
}

/** Picks an item from the SRD equipment and magic items and writes it as a new item file in `parent`. */
export function createItemFromSrd(parent?: string) {
  const folder = parent ?? useCampaign.getState().currentFolder();
  openSrdEquipment(
    async ({ name, notes, contents, ...rest }) => {
      const file = { ...newItemFile(name), notes, contents, ...itemStats(rest) };
      const path = await useCampaign.getState().createFileWith(folder, name, file);
      if (path) useWorkspace.getState().openFile(path, { mode: 'edit' });
    },
    { file: true },
  );
}

/**
 * Deletes files and folders without asking: Ctrl+Z in the sidebar brings them back (deleteHistory.ts).
 * The focus stays in the sidebar, so the shortcut works right away.
 */
export async function deleteItems(paths: string[]): Promise<void> {
  const sidebar = document.getElementById('sidebar');
  const hadFocus = !!sidebar?.contains(document.activeElement);
  await deletePaths(paths);
  const active = document.activeElement;
  if (sidebar && (hadFocus || !active || active === document.body) && !sidebar.contains(active))
    sidebar.focus({ preventScroll: true });
}

/** Context menu for a row that is part of a selection of several rows. */
export function selectionMenu(paths: string[]): MenuEntry[] {
  const tree = useCampaign.getState().tree;
  const files = paths.filter((p) => findNode(tree, p)?.kind === 'file');
  const items: MenuEntry[] = [];
  if (files.length)
    items.push(
      {
        label: files.length === 1 ? 'Open' : `Open ${files.length} files`,
        icon: 'file',
        onSelect: () => files.forEach((p, i) => useWorkspace.getState().openFile(p, { newTab: i > 0 })),
      },
      'separator',
    );
  items.push(
    { label: 'Cut', icon: 'scissors', onSelect: () => cutItems(paths) },
    { label: 'Copy', icon: 'copy', onSelect: () => copyItems(paths) },
    'separator',
    {
      label: `Delete ${topLevel(paths).length} items`,
      icon: 'trash',
      danger: true,
      onSelect: () => void deleteItems(paths),
    },
  );
  return items;
}

/**
 * The *Add from library* group: items and stat sheets from the library (opening on the campaign library) or the SRD.
 * Menus nest one level only, so folder menus list it next to *New file*.
 */
export function addFromLibraryMenu(parent?: string): MenuEntry[] {
  return [
    { label: 'Item from library…', icon: 'chest', onSelect: () => startCreateItemFromLibrary(parent) },
    { label: 'Item from SRD…', icon: 'chest', onSelect: () => createItemFromSrd(parent) },
    { label: 'Stat Sheet from library…', icon: 'user', onSelect: () => startCreateFromLibrary(parent) },
    {
      label: 'Stat Sheet from SRD…',
      icon: 'user',
      onSelect: () => openSrdCreatures({ target: 'file', parent: parent ?? useCampaign.getState().currentFolder() }),
    },
  ];
}

/** The entry that opens the *Add from library* group as a submenu. */
export function addFromLibraryEntry(parent?: string): MenuEntry {
  return { label: 'Add from library', icon: 'book', submenu: addFromLibraryMenu(parent) };
}

/** The *New file* entries; with `group` (the sidebar's header menu) the *Add from library* submenu comes last. */
export function newFileMenu(parent?: string, group = true): MenuEntry[] {
  return [
    { label: 'New Stat Sheet', icon: 'user', onSelect: () => startCreate('statSheet', parent) },
    { label: 'New Initiative', icon: 'sword', onSelect: () => startCreate('initiative', parent) },
    { label: 'New Party', icon: 'users', onSelect: () => startCreate('party', parent) },
    { label: 'New Card Index', icon: 'cards', onSelect: () => startCreate('cardIndex', parent) },
    { label: 'New Item', icon: 'chest', onSelect: () => startCreate('item', parent) },
    { label: 'New Text', icon: 'text', onSelect: () => startCreate('text', parent) },
    ...(group ? ['separator' as const, addFromLibraryEntry(parent)] : []),
  ];
}

/** The menu of a right-click on empty space in the sidebar: the campaign's root folder. */
export function rootMenu(): MenuEntry[] {
  return [
    { label: 'New file', icon: 'file-plus', submenu: newFileMenu('', false) },
    addFromLibraryEntry(''),
    { label: 'New folder', icon: 'folder-plus', onSelect: () => startCreate('folder', '') },
    'separator',
    { label: 'Paste', icon: 'paste', disabled: !hasCopied(), onSelect: () => void pasteItems('') },
  ];
}

export function contextMenu(node: TreeNode): MenuEntry[] {
  const { setEdit } = useTreeUi.getState();
  const items: MenuEntry[] = [];
  if (node.kind === 'file') {
    items.push(
      { label: 'Open', icon: 'file', onSelect: () => useWorkspace.getState().openFile(node.path) },
      {
        label: 'Open to the right',
        icon: 'split-right',
        onSelect: () => useWorkspace.getState().openFile(node.path, { direction: 'right' }),
      },
      {
        label: 'Open in new tab',
        icon: 'plus',
        onSelect: () => useWorkspace.getState().openFile(node.path, { newTab: true }),
      },
      'separator',
    );
  } else {
    // All new-file options sit in one submenu; only New folder stays at the top level.
    items.push(
      { label: 'New file', icon: 'file-plus', submenu: newFileMenu(node.path, false) },
      addFromLibraryEntry(node.path),
      {
        label: 'New folder',
        icon: 'folder-plus',
        onSelect: () => startCreate('folder', node.path),
      },
      'separator',
    );
  }
  items.push(
    { label: 'Cut', icon: 'scissors', onSelect: () => cutItems([node.path]) },
    { label: 'Copy', icon: 'copy', onSelect: () => copyItems([node.path]) },
    {
      label: 'Paste',
      icon: 'paste',
      disabled: !hasCopied(),
      onSelect: () => void pasteItems(node.kind === 'directory' ? node.path : dirname(node.path)),
    },
    'separator',
    { label: 'Rename', icon: 'pencil', onSelect: () => setEdit({ mode: 'rename', path: node.path }) },
    { label: 'Delete', icon: 'trash', danger: true, onSelect: () => void deleteItems([node.path]) },
  );
  return items;
}

/** Drag data of a sidebar row: the dragged path. With several rows selected, it is the row the drag started on. */
export const DRAG_TYPE = 'application/x-dungeon-manager-path';
/** Drag data of several sidebar rows: a JSON array of paths (set together with DRAG_TYPE). */
export const DRAG_PATHS_TYPE = 'application/x-dungeon-manager-paths';

/** The paths dragged from the sidebar: all selected rows, or the one row. */
export function draggedPaths(data: Pick<DataTransfer, 'types' | 'getData'>): string[] {
  if (data.types.includes(DRAG_PATHS_TYPE)) {
    try {
      const paths: unknown = JSON.parse(data.getData(DRAG_PATHS_TYPE));
      if (Array.isArray(paths) && paths.length && paths.every((p) => typeof p === 'string')) return paths as string[];
    } catch {
      // Fall back to the single path.
    }
  }
  const path = data.types.includes(DRAG_TYPE) ? data.getData(DRAG_TYPE) : '';
  return path ? [path] : [];
}

export function nameForEdit(path: string, kind: TreeNode['kind']): string {
  return kind === 'file' ? displayName(path) : basename(path);
}
