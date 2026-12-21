import type { MouseEvent } from 'react';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { usePalette } from '../commands/paletteStore';
import { openBacklinks } from '../backlinks/backlinksStore';

/** The entries every document offers on a right-click: the command palette and the backlinks panel. */
export function documentMenuEntries(): MenuEntry[] {
  return [
    { label: 'Command palette (Ctrl+P)', icon: 'list', onSelect: () => usePalette.getState().setOpen(true) },
    { label: 'Show backlinks', icon: 'link', onSelect: openBacklinks },
  ];
}

/**
 * A right-click in a document that nothing else answers (a card, a row, the text editor open their own menus) opens
 * the document menu. Text fields keep the browser's menu (copy, paste, spelling). See docs/ui/Window Layout.md#Menus
 */
export function openDocumentMenu(e: MouseEvent): void {
  if (e.defaultPrevented) return;
  const target = e.target instanceof Element ? e.target : null;
  if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
  e.preventDefault();
  openMenu({ x: e.clientX, y: e.clientY }, documentMenuEntries(), 'Document options');
}
