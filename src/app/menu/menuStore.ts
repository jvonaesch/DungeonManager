import { create } from 'zustand';
import type { IconName } from '../../icons/icons';

/** Popup menu used for context menus, the new-file menu and the tile menu. See docs/ui/Window Layout.md#Menus */
export interface MenuItem {
  label: string;
  icon?: IconName;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export type MenuEntry = MenuItem | 'separator';

interface MenuState {
  open: { x: number; y: number; items: MenuEntry[]; label: string } | null;
}

export const useMenuStore = create<MenuState>(() => ({ open: null }));

/** Opens a menu at a point (e.g. the mouse position) or below an element. */
export function openMenu(at: { x: number; y: number } | HTMLElement, items: MenuEntry[], label = 'Menu'): void {
  const point =
    at instanceof HTMLElement
      ? (() => {
          const r = at.getBoundingClientRect();
          return { x: r.left, y: r.bottom + 4 };
        })()
      : at;
  useMenuStore.setState({ open: { ...point, items, label } });
}

export function closeMenu(): void {
  useMenuStore.setState({ open: null });
}
