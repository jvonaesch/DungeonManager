import { useEffect, useState } from 'react';
import { useWorkspace } from '../../features/workspace/workspaceStore';
import { VIEW_SHORTCUTS, type ViewShortcut } from '../../features/documents/viewShortcuts';

/** For each view shortcut: does the active tile have its button, and is it enabled? */
export type ViewShortcutState = Partial<Record<ViewShortcut, 'enabled' | 'disabled'>>;

/** Reads the shortcut buttons (`data-shortcut`) inside `root`. */
export function readViewShortcuts(root: ParentNode | null | undefined): ViewShortcutState {
  const state: ViewShortcutState = {};
  if (!root) return state;
  for (const name of Object.keys(VIEW_SHORTCUTS) as ViewShortcut[]) {
    const button = root.querySelector<HTMLButtonElement>(`[data-shortcut="${name}"]`);
    if (button) state[name] = button.disabled ? 'disabled' : 'enabled';
  }
  return state;
}

const same = (a: ViewShortcutState, b: ViewShortcutState) =>
  (Object.keys(VIEW_SHORTCUTS) as ViewShortcut[]).every((name) => a[name] === b[name]);

/**
 * Which view shortcuts the active tile offers right now, kept up to date while tabs switch and views re-render.
 * The phone's bottom buttons use it to show *Previous* / *Next turn* and the rest drop-up only where they
 * work. See docs/ui/Phone Layout.md#Tab buttons
 */
export function useViewShortcutState(): ViewShortcutState {
  const api = useWorkspace((s) => s.api);
  const [state, setState] = useState<ViewShortcutState>({});

  useEffect(() => {
    const update = () => {
      const next = readViewShortcuts(api?.activeGroup?.element);
      setState((prev) => (same(prev, next) ? prev : next));
    };
    update();
    if (!api) return;
    // Views mount, re-render and enable/disable their buttons without telling dockview: watch the DOM.
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['disabled', 'data-shortcut'],
    });
    const panel = api.onDidActivePanelChange(update);
    const group = api.onDidActiveGroupChange(update);
    return () => {
      observer.disconnect();
      panel.dispose();
      group.dispose();
    };
  }, [api]);

  return state;
}
