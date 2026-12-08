import { Icon } from '../../icons/Icon';
import { useUi } from '../uiStore';
import { useRoller } from '../../features/dice/rollerStore';
import { InstallButton } from '../pwa/InstallButton';
import { manageFeatureLibrary } from '../../features/library/libraryPicker';

/** Narrow vertical bar on the far left. See docs/ui/Window Layout.md#Toolbar */
export function Toolbar() {
  const sidebarOpen = useUi((s) => s.sidebarOpen);
  const toggleSidebar = useUi((s) => s.toggleSidebar);
  const setSettingsOpen = useUi((s) => s.setSettingsOpen);
  const openRoller = useRoller((s) => s.openRoller);

  return (
    <nav className="toolbar" aria-label="Toolbar">
      <button
        type="button"
        className="icon-button"
        onClick={toggleSidebar}
        aria-expanded={sidebarOpen}
        aria-controls="sidebar"
        title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
      >
        <Icon
          name={sidebarOpen ? 'sidebar-collapse' : 'sidebar-expand'}
          label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        />
      </button>
      <button type="button" className="icon-button" onClick={() => openRoller()} title="Roll dice">
        <Icon name="d20" label="Roll dice" />
      </button>
      <button type="button" className="icon-button" onClick={manageFeatureLibrary} title="Feature library">
        <Icon name="book" label="Feature library" />
      </button>
      <div className="toolbar__spacer" />
      <InstallButton variant="toolbar" />
      <button type="button" className="icon-button" onClick={() => setSettingsOpen(true)} title="Settings">
        <Icon name="settings" label="Settings" />
      </button>
    </nav>
  );
}
