import type { StoreApi, UseBoundStore } from 'zustand';
import { Icon } from '../../icons/Icon';
import { openMenu } from '../../app/menu/menuStore';
import { useSaveToLibrary } from '../library/useSaveToLibrary';
import type { useRowReorder } from './useRowReorder';
import type { LibraryScope, LibraryState } from '../library/libraryStore';
import type { MenuEntry } from '../../app/menu/menuStore';
import { layoutLinkMenu, type LinkMenuParts } from '../library/linkMenuLayout';

/**
 * The "..." button of a feature or spell row in edit mode: a menu with save to library, move up / down and remove.
 * The button is also the drag handle for reordering (see `useRowReorder`).
 * See docs/ui/Stat Sheet View.md#Reordering features and spells
 */
export function RowMenu<T extends { name: string }>({
  entry,
  noun,
  library,
  index,
  count,
  onMove,
  onRemove,
  handleProps,
  extraItems = [],
  link,
  onSaved,
}: {
  entry: T;
  noun: 'feature' | 'spell';
  library: UseBoundStore<StoreApi<LibraryState<T>>>;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
  handleProps: ReturnType<ReturnType<typeof useRowReorder>['handleProps']>;
  /** Entries between the library entries and the move entries (e.g. the link options of a spell). */
  extraItems?: MenuEntry[];
  /** Link options laid out like in the item menu (the most important one first, then File and Library submenus); the save entries join the Library submenu. */
  link?: Omit<LinkMenuParts, 'saves'>;
  /** Called after the row was saved to a library; the row links itself to the entry it saved (see Library Links). */
  onSaved?: (scope: LibraryScope) => void;
}) {
  const { items, saved, note } = useSaveToLibrary(entry, library, onSaved);
  const name = entry.name || noun;
  return (
    <>
      <button
        type="button"
        className={`icon-button icon-button--small row-menu${saved ? ' feature__bookmark--saved' : ''}`}
        title={note || `${name} options (drag to reorder)`}
        aria-haspopup="menu"
        {...handleProps}
        onClick={(e) =>
          openMenu(
            e.currentTarget,
            [
              ...(link ? layoutLinkMenu({ ...link, saves: items }) : items),
              ...(extraItems.length ? (['separator', ...extraItems] as MenuEntry[]) : []),
              'separator',
              { label: 'Move up', icon: 'chevron-up', disabled: index === 0, onSelect: () => onMove(index, index - 1) },
              {
                label: 'Move down',
                icon: 'chevron-down',
                disabled: index === count - 1,
                onSelect: () => onMove(index, index + 1),
              },
              'separator',
              { label: `Remove ${noun}`, icon: 'trash', danger: true, onSelect: onRemove },
            ],
            `${name} options`,
          )
        }
      >
        <Icon name="more" size={14} label={`${name} actions`} />
      </button>
      {/* Announced to screen readers; sighted users see the button light up. */}
      <span className="feature__saved" role="status">
        {note}
      </span>
    </>
  );
}
