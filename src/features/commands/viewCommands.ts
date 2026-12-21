import { useWorkspace } from '../workspace/workspaceStore';

/**
 * Palette commands that press a button of the focused tab: a view marks the button with `data-command="…"`, and the
 * command clicks the enabled button of that name in the active tile, so it does exactly what the button does (like the
 * single-key shortcuts of `viewShortcuts.ts`). See docs/ui/Command Palette.md#Commands
 */
function button(name: string): HTMLButtonElement | null {
  const root = useWorkspace.getState().api?.activeGroup?.element;
  const found = root?.querySelector<HTMLButtonElement>(`[data-command="${name}"]`);
  return found && !found.disabled ? found : null;
}

/** Whether the focused tab has an enabled button for this command. */
export const hasViewCommand = (name: string): boolean => button(name) !== null;

/** Clicks it; false when there is none. */
export function runViewCommand(name: string): boolean {
  const found = button(name);
  found?.click();
  return found !== null;
}
