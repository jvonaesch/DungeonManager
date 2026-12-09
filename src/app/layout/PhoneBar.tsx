import { Icon } from '../../icons/Icon';
import { useUi } from '../uiStore';
import { useRoller } from '../../features/dice/rollerStore';
import { manageLibrary } from '../../features/library/libraryPicker';

/**
 * Floating buttons at the bottom of the phone layout: Library, a big Roll button in the centre, and Files
 * (the sidebar as a popup, which also holds Settings). See docs/ui/Phone Layout.md
 */
export function PhoneBar() {
  const filesOpen = useUi((s) => s.filesOpen);
  const setFilesOpen = useUi((s) => s.setFilesOpen);
  const openRoller = useRoller((s) => s.openRoller);

  return (
    <nav className="phone-bar" aria-label="Toolbar">
      <button
        type="button"
        className="phone-bar__button"
        onClick={() => {
          setFilesOpen(false);
          manageLibrary();
        }}
        title="Library"
      >
        <Icon name="book" size={22} label="Library" />
      </button>
      <button
        type="button"
        className="phone-bar__button phone-bar__roll"
        onClick={() => {
          setFilesOpen(false);
          openRoller();
        }}
        title="Roll dice"
      >
        <Icon name="d20" size={34} label="Roll dice" />
      </button>
      <button
        type="button"
        className="phone-bar__button"
        onClick={() => setFilesOpen(!filesOpen)}
        aria-expanded={filesOpen}
        aria-controls="sidebar"
        title={filesOpen ? 'Close files' : 'Files and settings'}
      >
        <Icon name={filesOpen ? 'close' : 'folder-open'} size={22} label={filesOpen ? 'Close files' : 'Files'} />
      </button>
    </nav>
  );
}
