import { Icon } from '../../icons/Icon';
import { useUi } from '../uiStore';
import { useRoller } from '../../features/dice/rollerStore';
import { InstallButton } from '../pwa/InstallButton';
import { manageLibrary } from '../../features/library/libraryPicker';
import { createNamed, type QuickKind } from '../../features/documents/namedFiles';
import { useCampaign } from '../../features/campaign/campaignStore';
import type { IconName } from '../../icons/icons';
import { isExperimentalType, useExperimentalEnabled } from '../../features/settings/experimental';

/** Quick "new file" buttons: create the file at once and focus its name in the view (namedFiles.ts). */
const NEW_FILES: { kind: QuickKind; icon: IconName; label: string }[] = [
  { kind: 'initiative', icon: 'hourglass', label: 'New initiative' },
  { kind: 'statSheet', icon: 'user', label: 'New stat sheet' },
  { kind: 'party', icon: 'users', label: 'New party' },
  { kind: 'tables', icon: 'table', label: 'New random tables' },
  { kind: 'spellList', icon: 'scroll', label: 'New spell list (experimental)' },
  { kind: 'cardIndex', icon: 'cards', label: 'New card index (experimental)' },
  { kind: 'text', icon: 'text', label: 'New text' },
];

/** Narrow vertical bar on the far left. See docs/ui/Window Layout.md#Toolbar */
export function Toolbar() {
  const sidebarOpen = useUi((s) => s.sidebarOpen);
  const toggleSidebar = useUi((s) => s.toggleSidebar);
  const setSettingsOpen = useUi((s) => s.setSettingsOpen);
  const openRoller = useRoller((s) => s.openRoller);
  const writable = useCampaign((s) => !!s.fs?.writable);
  const experimentalEnabled = useExperimentalEnabled();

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
      <button type="button" className="icon-button" onClick={manageLibrary} title="Library">
        <Icon name="book" label="Library" />
      </button>
      {NEW_FILES.filter(({ kind }) => experimentalEnabled || !isExperimentalType(kind)).map(({ kind, icon, label }) => (
        <button
          key={kind}
          type="button"
          className="icon-button"
          disabled={!writable}
          title={writable ? label : `${label} (open a writable campaign first)`}
          onClick={() => void createNamed(kind)}
        >
          <Icon name={icon} label={label} />
        </button>
      ))}
      <div className="toolbar__spacer" />
      <InstallButton variant="toolbar" />
      <button type="button" className="icon-button" onClick={() => setSettingsOpen(true)} title="Settings">
        <Icon name="settings" label="Settings" />
      </button>
    </nav>
  );
}
