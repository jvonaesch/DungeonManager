import { confirm } from '../../app/dialogs/confirmStore';
import type { MenuEntry } from '../../app/menu/menuStore';
import { useCampaign } from './campaignStore';
import { useTreeUi } from './treeUi';
import { basename, displayName } from './fs/paths';
import type { TreeNode } from './fs/types';
import { useWorkspace } from '../workspace/workspaceStore';
import { openSheetLibrary } from '../library/libraryPicker';
import type { StatSheet } from '../../types/statSheet';
import { openSrdCreatures } from '../srd/creaturePicker';

/** Shared file actions for the sidebar buttons, the context menu and keyboard shortcuts. */
export function startCreate(
  kind: 'folder' | 'statSheet' | 'initiative' | 'party',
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
    items.push(
      ...newFileMenu(node.path),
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

export const DRAG_TYPE = 'application/x-dungeon-manager-path';

export function nameForEdit(path: string, kind: TreeNode['kind']): string {
  return kind === 'file' ? displayName(path) : basename(path);
}
