import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { Icon } from '../../icons/Icon';
import { fileTypeIcon, useFileType } from './fileType';
import { useNoteIcon } from '../text/useNoteIcon';
import { openMenu } from '../../app/menu/menuStore';
import { useCampaign } from './campaignStore';
import { useTreeUi } from './treeUi';
import {
  contextMenu,
  deleteItems,
  draggedPaths,
  DRAG_PATHS_TYPE,
  DRAG_TYPE,
  nameForEdit,
  rootMenu,
  selectionMenu,
} from './actions';
import { copyInto, copyItems, cutItems, pasteItems } from './copyPaste';
import { neighbour, rangeBetween, topLevel, visiblePaths } from './selection';
import { dirname, displayName, isInside, isMarkdownPath } from './fs/paths';
import type { TreeNode } from './fs/types';
import { useWorkspace, wantsNewTab } from '../workspace/workspaceStore';
import { newFileLabels } from '../../types/dataFile';
import { useSettings } from '../settings/settingsStore';
import { hideImages } from './treeFilter';
import { droppedAsCopy, moveOrCopy } from '../workspace/dragCopy';
import { LIBRARY_ENTRY_DRAG_TYPE, createFileFromLibraryDrag } from '../library/libraryFiles';
import { carriesSheets, dropIntoFile, readDropPayload, sidebarFileType, takesDrops } from '../workspace/dropIntoFile';

/** Campaign file tree. See docs/ui/Window Layout.md#Sidebar */
export function FileTree() {
  const fullTree = useCampaign((s) => s.tree);
  const showImages = useSettings((s) => s.showImages);
  const tree = useMemo(() => (showImages ? fullTree : hideImages(fullTree)), [fullTree, showImages]);
  const edit = useTreeUi((s) => s.edit);
  const moveMany = useCampaign((s) => s.moveMany);
  const [rootDrop, setRootDrop] = useState(false);

  return (
    <div
      className={`file-tree-root${rootDrop ? ' is-drop-target' : ''}`}
      onDragOver={(e) => {
        const fromLibrary = e.dataTransfer.types.includes(LIBRARY_ENTRY_DRAG_TYPE);
        if (!fromLibrary && !e.dataTransfer.types.includes(DRAG_TYPE)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = fromLibrary ? 'copy' : moveOrCopy(e);
        setRootDrop(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setRootDrop(false)}
      onDrop={(e) => {
        setRootDrop(false);
        if (e.dataTransfer.types.includes(LIBRARY_ENTRY_DRAG_TYPE)) {
          e.preventDefault();
          void createFileFromLibraryDrag('', e.dataTransfer.getData(LIBRARY_ENTRY_DRAG_TYPE), e.ctrlKey || e.metaKey);
          return;
        }
        const paths = draggedPaths(e.dataTransfer);
        if (paths.length) void (droppedAsCopy(e.dataTransfer) ? copyInto(paths, '') : moveMany(paths, ''));
      }}
      onClick={(e) => e.target === e.currentTarget && useCampaign.getState().select(null)}
      // Right-click anywhere that has no menu of its own falls back to the root folder (new file / folder, paste).
      onContextMenu={(e) => {
        if (e.defaultPrevented || (e.target as Element).closest('input, textarea')) return;
        e.preventDefault();
        openMenu({ x: e.clientX, y: e.clientY }, rootMenu(), 'Campaign folder actions');
      }}
    >
      <ul className="file-tree" role="tree" aria-label="Campaign files" aria-multiselectable>
        {edit?.mode === 'create' && edit.parent === '' && <CreateRow />}
        {tree.map((node) => (
          <TreeItem key={node.path} node={node} depth={0} tree={tree} />
        ))}
      </ul>
      {tree.length === 0 && !edit && (
        <p className="file-tree__empty">This campaign is empty. Create a file or folder above.</p>
      )}
    </div>
  );
}

/** The icon of a file's type in the tree; only JSON files are read to find it, everything else is a plain file; notes (markdown) are read for their tags. */
function FileTypeIcon({ path }: { path: string }) {
  const type = useFileType(path.toLowerCase().endsWith('.json') ? path : undefined);
  // A note's icon follows its tags (Location, City, NPC…), like the picture of the note.
  const noteIcon = useNoteIcon(path);
  return (
    <Icon name={isMarkdownPath(path) ? noteIcon : fileTypeIcon(type)} size={14} className="icon file-tree__file-icon" />
  );
}

/** `tree`: the tree as shown (images may be hidden), for Shift+click ranges. */
function TreeItem({ node, depth, tree }: { node: TreeNode; depth: number; tree: TreeNode[] }) {
  const selected = useCampaign((s) => s.selection.includes(node.path));
  const open = useCampaign((s) => !!s.expanded[node.path]);
  const { select, toggleExpanded, moveMany } = useCampaign.getState();
  const edit = useTreeUi((s) => s.edit);
  const [dropTarget, setDropTarget] = useState(false);
  const renaming = edit?.mode === 'rename' && edit.path === node.path;
  const isDir = node.kind === 'directory';
  const showIcons = useSettings((s) => s.showFileIcons);

  /** Rows that act together: the whole selection if this row is part of it, otherwise just this row. */
  const group = () => {
    const { selection } = useCampaign.getState();
    return selection.length > 1 && selection.includes(node.path) ? selection : [node.path];
  };

  /** Middle click on a file opens it in a new tab in the background (Ctrl+click is the multi-select). */
  const onAuxClick = (e: MouseEvent) => {
    if (e.button !== 1) return;
    e.preventDefault();
    if (!isDir) useWorkspace.getState().openFile(node.path, { newTab: 'background' });
  };

  const onClick = (e: MouseEvent) => {
    // Shift+click must not select text between the rows.
    if (e.shiftKey) window.getSelection()?.removeAllRanges();
    const c = useCampaign.getState();
    if (!isDir && wantsNewTab(e)) {
      select(node.path);
      return useWorkspace.getState().openFile(node.path, { newTab: true });
    }
    if (e.ctrlKey || e.metaKey) return c.toggleSelect(node.path);
    if (e.shiftKey)
      return c.selectRange(rangeBetween(visiblePaths(tree, c.expanded), c.anchor ?? c.selected, node.path), node.path);
    activate();
  };

  const activate = () => {
    select(node.path);
    if (isDir) toggleExpanded(node.path);
    else useWorkspace.getState().openFile(node.path, { newTab: useSettings.getState().alwaysNewTab });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'F2') useTreeUi.getState().setEdit({ mode: 'rename', path: node.path });
    else if (e.key === 'Delete') void deleteItems(group());
    else if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'x') cutItems(group());
    else if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'c') copyItems(group());
    else if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'v')
      void pasteItems(isDir ? node.path : dirname(node.path));
    else if (e.key === 'Escape' && useCampaign.getState().selection.length > 1) select(node.path);
    else if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'a') {
      // Every row that is shown, the current row stays the current one.
      const c = useCampaign.getState();
      c.selectRange(visiblePaths(tree, c.expanded), node.path);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Arrows move to the next row; with Shift the selection grows from its anchor to that row.
      const c = useCampaign.getState();
      const visible = visiblePaths(tree, c.expanded);
      const next = neighbour(visible, node.path, e.key === 'ArrowDown' ? 1 : -1);
      if (!next) return;
      if (e.shiftKey) c.selectRange(rangeBetween(visible, c.anchor ?? node.path, next), next);
      else select(next);
      focusRow(e.currentTarget, next);
    } else if (isDir && e.key === 'ArrowRight') toggleExpanded(node.path, true);
    else if (isDir && e.key === 'ArrowLeft') toggleExpanded(node.path, false);
    else return;
    e.preventDefault();
  };

  const dropProps = isDir
    ? {
        onDragOver: (e: DragEvent) => {
          const fromLibrary = e.dataTransfer.types.includes(LIBRARY_ENTRY_DRAG_TYPE);
          if (!fromLibrary && !e.dataTransfer.types.includes(DRAG_TYPE)) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = fromLibrary ? 'copy' : moveOrCopy(e);
          setDropTarget(true);
        },
        onDragLeave: () => setDropTarget(false),
        onDrop: (e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          setDropTarget(false);
          if (e.dataTransfer.types.includes(LIBRARY_ENTRY_DRAG_TYPE)) {
            // A library entry with a file type of its own becomes a file in this folder (and the folder opens).
            void createFileFromLibraryDrag(
              node.path,
              e.dataTransfer.getData(LIBRARY_ENTRY_DRAG_TYPE),
              e.ctrlKey || e.metaKey,
            );
            return;
          }
          const paths = draggedPaths(e.dataTransfer).filter((path) => !isInside(node.path, path));
          if (paths.length)
            void (droppedAsCopy(e.dataTransfer) ? copyInto(paths, node.path) : moveMany(paths, node.path));
        },
      }
    : {
        // Everything that file can hold is added to it (see dropIntoFile.ts). A library item or stat sheet that it can't
        // hold becomes a file in the folder of this one.
        onDragOver: (e: DragEvent) => {
          if (!useCampaign.getState().fs?.writable) return;
          const types = e.dataTransfer.types;
          const holds = carriesSheets(types) && takesDrops(sidebarFileType(node.path, node.lastModified), types);
          if (!holds && !types.includes(LIBRARY_ENTRY_DRAG_TYPE)) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'copy';
          setDropTarget(holds);
        },
        onDragLeave: () => setDropTarget(false),
        onDrop: (e: DragEvent) => {
          setDropTarget(false);
          const types = e.dataTransfer.types;
          const holds = carriesSheets(types) && takesDrops(sidebarFileType(node.path, node.lastModified), types);
          if (!holds && !types.includes(LIBRARY_ENTRY_DRAG_TYPE)) return;
          e.preventDefault();
          e.stopPropagation();
          if (holds) void dropIntoFile(node.path, readDropPayload(e.dataTransfer));
          else
            void createFileFromLibraryDrag(
              dirname(node.path),
              e.dataTransfer.getData(LIBRARY_ENTRY_DRAG_TYPE),
              e.ctrlKey || e.metaKey,
            );
        },
      };

  return (
    <li role="treeitem" aria-expanded={isDir ? open : undefined} aria-selected={selected} className="file-tree__item">
      {renaming ? (
        <NameInput
          depth={depth}
          initial={nameForEdit(node.path, node.kind)}
          onSubmit={async (name) => !!(await useCampaign.getState().rename(node.path, name))}
        />
      ) : (
        <button
          type="button"
          className={`file-tree__row${selected ? ' is-selected' : ''}${dropTarget ? ' is-drop-target' : ''}`}
          style={{ paddingLeft: 8 + depth * 14 }}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(DRAG_TYPE, node.path);
            const paths = topLevel(group());
            if (paths.length > 1) e.dataTransfer.setData(DRAG_PATHS_TYPE, JSON.stringify(paths));
            // Move within the tree, copy into other views (e.g. a stat sheet into the Initiative view).
            e.dataTransfer.effectAllowed = 'copyMove';
          }}
          onClick={onClick}
          // Stops the browser's autoscroll circle on a middle press.
          onMouseDown={(e) => e.button === 1 && e.preventDefault()}
          onAuxClick={onAuxClick}
          data-path={node.path}
          onDoubleClick={(e) => !isDir && useWorkspace.getState().openFile(node.path, { newTab: wantsNewTab(e) })}
          onKeyDown={onKeyDown}
          onContextMenu={(e) => {
            e.preventDefault();
            const paths = group();
            if (paths.length > 1)
              return openMenu({ x: e.clientX, y: e.clientY }, selectionMenu(paths), `${paths.length} selected items`);
            select(node.path);
            openMenu({ x: e.clientX, y: e.clientY }, contextMenu(node), `${node.name} actions`);
          }}
          title={node.path}
          {...dropProps}
        >
          {isDir ? (
            <Icon name="chevron-right" size={14} className="icon file-tree__chevron" />
          ) : showIcons ? (
            <FileTypeIcon path={node.path} />
          ) : (
            <span className="file-tree__spacer" />
          )}
          <span className="file-tree__label">{isDir ? node.name : displayName(node.name)}</span>
        </button>
      )}
      {isDir && open && (
        <ul role="group" className="file-tree file-tree--nested" style={{ ['--depth' as string]: depth }}>
          {edit?.mode === 'create' && edit.parent === node.path && <CreateRow depth={depth + 1} />}
          {node.children.map((child) => (
            <TreeItem key={child.path} node={child} depth={depth + 1} tree={tree} />
          ))}
        </ul>
      )}
    </li>
  );
}

function CreateRow({ depth = 0 }: { depth?: number }) {
  const edit = useTreeUi((s) => s.edit);
  if (edit?.mode !== 'create') return null;
  const placeholder = edit.kind === 'folder' ? 'Folder name' : `${newFileLabels[edit.kind]} name`;
  return (
    <li className="file-tree__item">
      <NameInput
        depth={depth}
        initial={edit.template?.name ?? ''}
        submitUnchanged
        placeholder={placeholder}
        icon={
          edit.kind === 'folder'
            ? 'folder-plus'
            : edit.kind === 'statSheet'
              ? 'user'
              : edit.kind === 'party'
                ? 'users'
                : edit.kind === 'tables'
                  ? 'table'
                  : edit.kind === 'spellList'
                    ? 'scroll'
                    : edit.kind === 'cardIndex'
                      ? 'cards'
                      : edit.kind === 'item'
                        ? 'chest'
                        : edit.kind === 'text'
                          ? 'text'
                          : 'sword'
        }
        onSubmit={async (name) => {
          const c = useCampaign.getState();
          const path =
            edit.kind === 'folder'
              ? await c.createFolder(edit.parent, name)
              : await c.createFile(edit.parent, name, edit.kind, edit.template);
          if (path && edit.kind !== 'folder')
            // New stat sheets start in edit mode, whatever the default mode in Settings is.
            useWorkspace.getState().openFile(path, edit.kind === 'statSheet' ? { mode: 'edit' } : undefined);
          return !!path;
        }}
      />
    </li>
  );
}

function NameInput({
  depth,
  initial,
  placeholder,
  icon,
  submitUnchanged = false,
  onSubmit,
}: {
  depth: number;
  initial: string;
  /** Submit the initial value as it is (a name proposed for a new file); otherwise unchanged means cancel. */
  submitUnchanged?: boolean;
  placeholder?: string;
  icon?: 'folder-plus' | 'user' | 'users' | 'sword' | 'table' | 'scroll' | 'cards' | 'chest' | 'text';
  onSubmit: (name: string) => Promise<boolean>;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initial);
  const done = useRef(false);
  const cancel = () => useTreeUi.getState().setEdit(null);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const submit = async () => {
    if (done.current) return;
    if (!value.trim() || (value === initial && !submitUnchanged)) return cancel();
    done.current = true;
    if (await onSubmit(value)) cancel();
    else {
      done.current = false;
      ref.current?.focus();
    }
  };

  return (
    <div className="file-tree__row file-tree__row--editing" style={{ paddingLeft: 8 + depth * 14 }}>
      {icon ? <Icon name={icon} size={14} /> : <span className="file-tree__spacer" />}
      <input
        ref={ref}
        className="file-tree__input"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder ?? 'New name'}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void submit();
          if (e.key === 'Escape') {
            done.current = true;
            cancel();
          }
        }}
        onBlur={() => void submit()}
      />
    </div>
  );
}

/** Moves the keyboard focus to the row of `path` (a row next to `from`, inside the same tree). */
function focusRow(from: Element, path: string) {
  const root = from.closest('.file-tree-root');
  const rows = root?.querySelectorAll<HTMLElement>('[data-path]');
  rows?.forEach((row) => row.dataset.path === path && row.focus());
}
