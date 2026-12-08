import { FileTree } from '../../features/campaign/FileTree';

/** File browser for the open campaign. See docs/ui/Window Layout.md#Sidebar */
export function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Campaign files">
      <header className="sidebar__header">
        <span className="sidebar__title">Campaign</span>
        {/* TODO(Phase 2): wire up to the campaign vault */}
        <button className="icon-button icon-button--small" title="New folder">
          ＋📁
        </button>
        <button className="icon-button icon-button--small" title="New file">
          ＋📄
        </button>
      </header>
      <FileTree />
    </aside>
  );
}
