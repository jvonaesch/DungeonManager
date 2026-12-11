import { confirm } from '../../app/dialogs/confirmStore';
import type { MenuEntry } from '../../app/menu/menuStore';
import { findNode, useCampaign } from './campaignStore';
import { topLevel } from './selection';
import { useTreeUi } from './treeUi';
import { basename, displayName } from './fs/paths';
import type { TreeNode } from './fs/types';
import { useWorkspace } from '../workspace/workspaceStore';
import { openSheetLibrary } from '../library/libraryPicker';
import type { StatSheet } from '../../types/statSheet';
import { openSrdCreatures } from '../srd/creaturePicker';

/** Shared file actions for the sidebar buttons, the context menu and keyboard shortcuts. */
export function startCreate(
  kind: 'folder' | 'statSheet' | 'initiative' | 'party' | 'tables',
  parent = useCampaign.getState().currentFolder(),
  template?: StatSheet,
) {
  if (parent) useCampaign.getState().toggleExpanded(parent, true);
  useTreeUi.getState().setEdit({ mode: 'create', parent, kind, template });
}

/** Picks a stat sheet from the library, then asks for the name of the new file (the sheet's name to start with). */
export function startCreateFromLibrary(parent?: string) {
  openSheetLibrary((template) => startCreate('statSheet', parent, template), 'New stat sheet from library');
}

export async function deleteWithConfirm(node: TreeNode): Promise<void> {
  const what =
    node.kind === 'directory' ? `the folder "${node.name}" and everything in it` : `"${displayName(node.name)}"`;
  const ok = await confirm({
    title: node.kind === 'directory' ? 'Delete folder?' : 'Delete file?',
    message: `This permanently deletes ${what} from the campaign folder on your device.`,
    confirmLabel: 'Delete',
    danger: true,
  });
  if (ok) await useCampaign.getState().remove(node.path);
}

/** Deletes several files and folders after one confirmation. */
export async function deleteManyWithConfirm(paths: string[]): Promise<void> {
  const targets = topLevel(paths);
  if (targets.length === 1) {
    const node = findNode(useCampaign.getState().tree, targets[0]);
    if (node) return deleteWithConfirm(node);
  }
  if (!targets.length) return;
  const ok = await confirm({
    title: `Delete ${targets.length} items?`,
    message: `This permanently deletes ${targets.length} selected files and folders (with everything in them) from the campaign folder on your device.`,
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  for (const path of targets) await useCampaign.getState().remove(path);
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
        onSelect: () => files.forEach((p) => useWorkspace.getState().openFile(p)),
      },
      'separator',
    );
  items.push({
    label: `Delete ${topLevel(paths).length} items`,
    icon: 'trash',
    danger: true,
    onSelect: () => void deleteManyWithConfirm(paths),
  });
  return items;
}

export function newFileMenu(parent?: string): MenuEntry[] {
  return [
    { label: 'New Stat Sheet', icon: 'user', onSelect: () => startCreate('statSheet', parent) },
    { label: 'New Stat Sheet from library…', icon: 'book', onSelect: () => startCreateFromLibrary(parent) },
    {
      label: 'New Stat Sheet from SRD…',
      icon: 'book',
      onSelect: () => openSrdCreatures({ target: 'file', parent: parent ?? useCampaign.getState().currentFolder() }),
    },
    { label: 'New Initiative', icon: 'hourglass', onSelect: () => startCreate('initiative', parent) },
    { label: 'New Party', icon: 'users', onSelect: () => startCreate('party', parent) },
    { label: 'New Random Tables (experimental)', icon: 'table', onSelect: () => startCreate('tables', parent) },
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
      'separator',
    );
  } else {
    // All new-file options sit in one submenu; only New folder stays at the top level.
    items.push(
      { label: 'New file', icon: 'file-plus', submenu: newFileMenu(node.path) },
      {
        label: 'New folder',
        icon: 'folder-plus',
        onSelect: () => startCreate('folder', node.path),
      },
      'separator',
    );
  }
  items.push(
    { label: 'Rename', icon: 'pencil', onSelect: () => setEdit({ mode: 'rename', path: node.path }) },
    { label: 'Delete', icon: 'trash', danger: true, onSelect: () => void deleteWithConfirm(node) },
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
