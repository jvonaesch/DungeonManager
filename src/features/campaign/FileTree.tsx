import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Icon } from '../../icons/Icon';
import { openMenu } from '../../app/menu/menuStore';
import { useCampaign } from './campaignStore';
import { useTreeUi } from './treeUi';
import { contextMenu, deleteWithConfirm, DRAG_TYPE, nameForEdit } from './actions';
import { displayName, isInside } from './fs/paths';
import type { TreeNode } from './fs/types';
import { useWorkspace } from '../workspace/workspaceStore';
import { dataFileLabels } from '../../types/dataFile';
import { useSettings } from '../settings/settingsStore';
import { hideImages } from './treeFilter';

/** Campaign file tree. See docs/ui/Window Layout.md#Sidebar */
export function FileTree() {
  const fullTree = useCampaign((s) => s.tree);
  const showImages = useSettings((s) => s.showImages);
  const tree = useMemo(() => (showImages ? fullTree : hideImages(fullTree)), [fullTree, showImages]);
  const edit = useTreeUi((s) => s.edit);
  const move = useCampaign((s) => s.move);
  const [rootDrop, setRootDrop] = useState(false);

  return (
    <div
      className={`file-tree-root${rootDrop ? ' is-drop-target' : ''}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setRootDrop(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setRootDrop(false)}
      onDrop={(e) => {
        setRootDrop(false);
        const path = e.dataTransfer.getData(DRAG_TYPE);
        if (path) void move(path, '');
      }}
      onClick={(e) => e.target === e.currentTarget && useCampaign.getState().select(null)}
    >
      <ul className="file-tree" role="tree" aria-label="Campaign files">
        {edit?.mode === 'create' && edit.parent === '' && <CreateRow />}
        {tree.map((node) => (
          <TreeItem key={node.path} node={node} depth={0} />
        ))}
      </ul>
      {tree.length === 0 && !edit && (
        <p className="file-tree__empty">This campaign is empty. Create a file or folder above.</p>
      )}
    </div>
  );
}

function TreeItem({ node, depth }: { node: TreeNode; depth: number }) {
  const selected = useCampaign((s) => s.selected === node.path);
  const open = useCampaign((s) => !!s.expanded[node.path]);
  const { select, toggleExpanded, move } = useCampaign.getState();
  const edit = useTreeUi((s) => s.edit);
  const [dropTarget, setDropTarget] = useState(false);
  const renaming = edit?.mode === 'rename' && edit.path === node.path;
  const isDir = node.kind === 'directory';

  const activate = () => {
    select(node.path);
    if (isDir) toggleExpanded(node.path);
    else useWorkspace.getState().openFile(node.path);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'F2') useTreeUi.getState().setEdit({ mode: 'rename', path: node.path });
    else if (e.key === 'Delete') void deleteWithConfirm(node);
    else if (isDir && e.key === 'ArrowRight') toggleExpanded(node.path, true);
    else if (isDir && e.key === 'ArrowLeft') toggleExpanded(node.path, false);
    else return;
    e.preventDefault();
  };

  const dropProps = isDir
    ? {
        onDragOver: (e: DragEvent) => {
          if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'move';
          setDropTarget(true);
        },
        onDragLeave: () => setDropTarget(false),
        onDrop: (e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          setDropTarget(false);
          const path = e.dataTransfer.getData(DRAG_TYPE);
          if (path && !isInside(node.path, path)) void move(path, node.path);
        },
      }
    : {};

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
            // Move within the tree, copy into other views (e.g. a stat sheet into the Initiative view).
            e.dataTransfer.effectAllowed = 'copyMove';
          }}
          onClick={activate}
          onDoubleClick={() => !isDir && useWorkspace.getState().openFile(node.path)}
          onKeyDown={onKeyDown}
          onContextMenu={(e) => {
            e.preventDefault();
            select(node.path);
            openMenu({ x: e.clientX, y: e.clientY }, contextMenu(node), `${node.name} actions`);
          }}
          title={node.path}
          {...dropProps}
        >
          {isDir ? (
            <Icon name="chevron-right" size={14} className="icon file-tree__chevron" />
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
            <TreeItem key={child.path} node={child} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

function CreateRow({ depth = 0 }: { depth?: number }) {
  const edit = useTreeUi((s) => s.edit);
  if (edit?.mode !== 'create') return null;
  const placeholder = edit.kind === 'folder' ? 'Folder name' : `${dataFileLabels[edit.kind]} name`;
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
                : 'hourglass'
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
  icon?: 'folder-plus' | 'user' | 'users' | 'hourglass';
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
