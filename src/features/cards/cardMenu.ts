import type { MenuEntry } from '../../app/menu/menuStore';

/** Options menu entries shared by the cards of a card index. See docs/ui/Card Index View.md */

/** Menu entries shared by the plain cards: edit toggle, move and remove (the move entries come from the index). */
export interface PlainCardActions {
  tabEdit: boolean;
  editing: boolean;
  live: boolean;
  path: string;
  onToggleEdit: () => void;
  onRemove: () => void;
  /** Moves up or down (the entries stay out of the menu when absent). */
  onMove?: (by: -1 | 1) => void;
  first?: boolean;
  last?: boolean;
}

export function editEntry({ tabEdit, editing, onToggleEdit }: PlainCardActions): MenuEntry | null {
  return tabEdit
    ? null
    : {
        label: editing ? 'Done editing' : 'Edit',
        icon: editing ? 'check' : 'pencil',
        onSelect: onToggleEdit,
      };
}

export function endEntries(a: PlainCardActions, noun: string): (MenuEntry | null)[] {
  return [
    a.onMove ? 'separator' : null,
    a.onMove ? { label: 'Move up', icon: 'chevron-up', disabled: !!a.first, onSelect: () => a.onMove?.(-1) } : null,
    a.onMove ? { label: 'Move down', icon: 'chevron-down', disabled: !!a.last, onSelect: () => a.onMove?.(1) } : null,
    'separator',
    { label: `Remove ${noun}`, icon: 'trash', danger: true, onSelect: a.onRemove },
  ];
}

/**
 * The *Library* submenu of a card's options and right-click menu: save (or update) the card in the campaign and the
 * global library, put after the card's own options. Nothing when there is no library to save to.
 */
export function libraryEntries(items: MenuEntry[]): MenuEntry[] {
  return items.length ? ['separator', { label: 'Library', icon: 'bookmark', submenu: items }] : [];
}
