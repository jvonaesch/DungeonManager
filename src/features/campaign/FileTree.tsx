import { useState } from 'react';
import type { TreeNode } from './treeNode';
import { displayName } from './treeNode';
import { Icon } from '../../icons/Icon';

// TODO(Phase 2): replace with the tree read from the opened campaign folder.
const demoTree: TreeNode[] = [
  {
    kind: 'directory',
    name: 'characters',
    path: 'characters',
    children: [{ kind: 'file', name: 'aria-windrunner.json', path: 'characters/aria-windrunner.json' }],
  },
  {
    kind: 'directory',
    name: 'creatures',
    path: 'creatures',
    children: [{ kind: 'file', name: 'goblin.json', path: 'creatures/goblin.json' }],
  },
  {
    kind: 'directory',
    name: 'encounters',
    path: 'encounters',
    children: [{ kind: 'file', name: 'goblin-ambush.json', path: 'encounters/goblin-ambush.json' }],
  },
];

/** Recursive tree view. See docs/ui/Window Layout.md#Sidebar */
export function FileTree({ nodes = demoTree }: { nodes?: TreeNode[] }) {
  return (
    <ul className="file-tree" role="tree">
      {nodes.map((node) => (
        <FileTreeItem key={node.path} node={node} />
      ))}
    </ul>
  );
}

function FileTreeItem({ node }: { node: TreeNode }) {
  const [open, setOpen] = useState(false);

  if (node.kind === 'file') {
    return (
      <li role="treeitem" className="file-tree__item file-tree__file">
        {displayName(node.name)}
      </li>
    );
  }

  return (
    <li role="treeitem" aria-expanded={open} className="file-tree__item">
      <button type="button" className="file-tree__folder" onClick={() => setOpen((o) => !o)}>
        <Icon name="chevron-right" size={14} className="icon file-tree__chevron" />
        {node.name}
      </button>
      {open && node.children.length > 0 && (
        <ul role="group" className="file-tree file-tree--nested">
          {node.children.map((child) => (
            <FileTreeItem key={child.path} node={child} />
          ))}
        </ul>
      )}
    </li>
  );
}
