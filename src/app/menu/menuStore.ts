import { create } from 'zustand';
import type { AnyIconName } from '../../icons/extensionIcons';

/** Popup menu used for context menus, the new-file menu and the tile menu. See docs/ui/Window Layout.md#Menus */
export interface MenuItem {
  label: string;
  icon?: AnyIconName;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

/** An entry that opens a submenu to its side (hover, click, Enter or ArrowRight) instead of doing something. */
export interface MenuSubmenu {
  label: string;
  icon?: AnyIconName;
  disabled?: boolean;
  /** Drawn in the danger colour (a submenu of deleting actions). */
  danger?: boolean;
  submenu: MenuEntry[];
}

export type MenuEntry = MenuItem | MenuSubmenu | 'separator';

export function isSubmenu(entry: MenuEntry): entry is MenuSubmenu {
  return entry !== 'separator' && 'submenu' in entry;
}

interface MenuState {
  /** `above`: `y` is where the menu's bottom edge goes (a drop-up, e.g. from the phone's bottom buttons). */
  open: { x: number; y: number; items: MenuEntry[]; label: string; above?: boolean } | null;
}

export const useMenuStore = create<MenuState>(() => ({ open: null }));

/**
 * Opens a menu at a point (e.g. the mouse position) or below an element. With `above` it opens upwards from
 * the element instead, right-aligned to it (a drop-up).
 */
export function openMenu(
  at: { x: number; y: number } | HTMLElement,
  items: MenuEntry[],
  label = 'Menu',
  { above = false }: { above?: boolean } = {},
): void {
  const point =
    at instanceof HTMLElement
      ? (() => {
          const r = at.getBoundingClientRect();
          return above ? { x: r.right, y: r.top - 8 } : { x: r.left, y: r.bottom + 4 };
        })()
      : at;
  useMenuStore.setState({ open: { ...point, items, label, above } });
}

export function closeMenu(): void {
  useMenuStore.setState({ open: null });
}
