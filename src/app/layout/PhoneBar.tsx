import { Icon } from '../../icons/Icon';
import { useUi } from '../uiStore';
import { openMenu } from '../menu/menuStore';
import { useRoller } from '../../features/dice/rollerStore';
import { manageLibrary } from '../../features/library/libraryPicker';
import { useWorkspace } from '../../features/workspace/workspaceStore';
import { runViewShortcut, type ViewShortcut } from '../../features/documents/viewShortcuts';
import { gameSystemNow } from '../../systems/campaignSystem';
import { useViewShortcutState } from './useViewShortcutState';

/** Presses the view's own button for `shortcut` in the open tab, so the result is exactly the same. */
const run = (shortcut: ViewShortcut) => runViewShortcut(useWorkspace.getState().api?.activeGroup?.element, shortcut);

/**
 * Floating buttons at the bottom of the phone layout: Library, a big Roll button in the centre, and Files
 * (the sidebar as a popup, which also holds Settings). Depending on the open tab, *Previous* / *Next turn*
 * (initiative) or a rest drop-up (stat sheet, party) join them on the sides. See docs/ui/Phone Layout.md
 */
export function PhoneBar() {
  const filesOpen = useUi((s) => s.filesOpen);
  const setFilesOpen = useUi((s) => s.setFilesOpen);
  const openRoller = useRoller((s) => s.openRoller);
  const shortcuts = useViewShortcutState();

  // The tab's own buttons are hidden while the files popup covers the tab.
  const tab = filesOpen ? {} : shortcuts;
  const hasRest = !!tab['short-rest'] || !!tab['long-rest'];
  const left = tab['previous-turn'] ? (
    <button
      type="button"
      className="phone-bar__button phone-bar__side"
      disabled={tab['previous-turn'] === 'disabled'}
      onClick={() => run('previous-turn')}
      title="Previous turn"
    >
      <Icon name="skip-back" size={22} label="Previous turn" />
    </button>
  ) : null;
  const right = tab['next-turn'] ? (
    <button
      type="button"
      className="phone-bar__button phone-bar__side"
      disabled={tab['next-turn'] === 'disabled'}
      onClick={() => run('next-turn')}
      title="Next turn"
    >
      <Icon name="skip-forward" size={22} label="Next turn" />
    </button>
  ) : hasRest ? (
    <button
      type="button"
      className="phone-bar__button phone-bar__side"
      aria-haspopup="menu"
      onClick={(e) =>
        openMenu(
          e.currentTarget,
          gameSystemNow().rests.kinds.map((kind) => ({
            label: gameSystemNow().rests.labels[kind],
            icon: kind === 'short' ? ('hourglass' as const) : ('moon' as const),
            disabled: tab[`${kind}-rest`] !== 'enabled',
            onSelect: () => run(`${kind}-rest`),
          })),
          'Rests',
          { above: true },
        )
      }
      title="Rests"
    >
      <Icon name="campfire" size={22} label="Rests" />
    </button>
  ) : null;
  // An empty slot on the other side keeps the Roll button in the middle.
  const spacer = <span className="phone-bar__spacer" aria-hidden="true" />;

  return (
    <nav className="phone-bar" aria-label="Toolbar">
      {left ?? (right && spacer)}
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
      {right ?? (left && spacer)}
    </nav>
  );
}
