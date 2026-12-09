import { useEffect } from 'react';
import { useWorkspace } from '../workspace/workspaceStore';
import { isTextEntry } from './undo';

/**
 * Single-key shortcuts for the focused tab: the views mark their buttons with `data-shortcut="…"`, and a key
 * press clicks the enabled button of that name in the active tile, so a shortcut does exactly what the button
 * does. See docs/concepts/Documents.md#Keyboard shortcuts
 */
export type ViewShortcut = 'next-turn' | 'previous-turn' | 'short-rest' | 'long-rest';

/** Key and label of each shortcut, as shown in button titles. */
export const VIEW_SHORTCUTS: Record<ViewShortcut, { key: string; shift: boolean; label: string }> = {
  'next-turn': { key: 'n', shift: false, label: 'N' },
  'previous-turn': { key: 'p', shift: false, label: 'P' },
  'short-rest': { key: 's', shift: true, label: 'Shift+S' },
  'long-rest': { key: 'l', shift: true, label: 'Shift+L' },
};

/** The shortcut a key press stands for, if any (no Ctrl, Cmd or Alt). */
export function viewShortcutOf(
  e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
): ViewShortcut | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const key = e.key.toLowerCase();
  for (const [name, s] of Object.entries(VIEW_SHORTCUTS))
    if (s.key === key && s.shift === e.shiftKey) return name as ViewShortcut;
  return null;
}

/** "Next turn (N)" */
export const withShortcut = (title: string, shortcut: ViewShortcut) => `${title} (${VIEW_SHORTCUTS[shortcut].label})`;

/** Clicks the enabled button for `shortcut` inside `root`; false when there is none. */
export function runViewShortcut(root: ParentNode | null | undefined, shortcut: ViewShortcut): boolean {
  const button = root?.querySelector<HTMLButtonElement>(`[data-shortcut="${shortcut}"]`);
  if (!button || button.disabled) return false;
  button.click();
  return true;
}

/** Listens for the view shortcuts. Mounted once in App.tsx. */
export function useViewShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const shortcut = viewShortcutOf(e);
      if (!shortcut || e.defaultPrevented || e.repeat || isTextEntry(e.target)) return;
      if (e.target instanceof HTMLSelectElement) return;
      if (document.querySelector('dialog[open]')) return;
      const group = useWorkspace.getState().api?.activeGroup;
      if (runViewShortcut(group?.element, shortcut)) e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
