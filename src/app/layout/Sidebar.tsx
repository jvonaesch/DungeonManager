import { FileTree } from '../../features/campaign/FileTree';
import { Icon } from '../../icons/Icon';

/** File browser for the open campaign. See docs/ui/Window Layout.md#Sidebar */
export function Sidebar({ open }: { open: boolean }) {
  return (
    <aside id="sidebar" className="sidebar" aria-label="Campaign files" hidden={!open}>
      <header className="sidebar__header">
        <span className="sidebar__title">Campaign</span>
        {/* TODO(Phase 2): wire up to the campaign vault */}
        <button type="button" className="icon-button icon-button--small" title="New folder">
          <Icon name="folder-plus" size={16} label="New folder" />
        </button>
        <button type="button" className="icon-button icon-button--small" title="New file">
          <Icon name="file-plus" size={16} label="New file" />
        </button>
      </header>
      <FileTree />
    </aside>
  );
}
