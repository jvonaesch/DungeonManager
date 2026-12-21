import type { AnyIconName } from '../../icons/extensionIcons';
import { create } from 'zustand';

/**
 * The command registry: everything the command palette (Ctrl+P) can run. The core registers its own commands
 * (`builtin.ts`); imported extensions can add theirs through `registerCommand` of the host API (`hostApi.ts`).
 * See docs/ui/Command Palette.md
 */
export interface Command {
  /** Unique id, e.g. `print.document`. Extensions must prefix theirs with `<extension id>.`: removing the extension removes them. Registering an id again replaces the command. */
  id: string;
  /** Shown in the palette and searched. */
  title: string;
  /** Hint shown beside the title (`Ctrl+P`); it is only a label, the command does not bind the key itself. */
  shortcut?: string;
  /** Shown before the title: a built-in icon, or one of the extension's own (`<extension id>.<name>`). */
  icon?: AnyIconName;
  /** The command is listed only while this returns true (default: always). Checked every time the palette opens or its text changes. */
  when?: () => boolean;
  run: () => void | Promise<void>;
}

const commands = new Map<string, Command>();

/** Counts changes, so the palette renders again after a command was added or removed. */
export const useCommandVersion = create<{ version: number }>()(() => ({ version: 0 }));

const bump = () => useCommandVersion.setState((s) => ({ version: s.version + 1 }));

/** Adds a command (or replaces the one with this id) and returns a function that removes it again. */
export function registerCommand(command: Command): () => void {
  commands.set(command.id, command);
  bump();
  return () => unregisterCommand(command.id);
}

/** Removes a command; false when there was none. */
export function unregisterCommand(id: string): boolean {
  const removed = commands.delete(id);
  if (removed) bump();
  return removed;
}

/** The commands whose `when` allows them right now, in registration order. A throwing `when` hides its command. */
export function listCommands(): Command[] {
  return [...commands.values()].filter((c) => {
    try {
      return c.when?.() ?? true;
    } catch {
      return false;
    }
  });
}

/** Removes the commands whose id starts with `<extensionId>.` (an imported extension that is removed or switched off). */
export function unregisterCommandsOf(extensionId: string): void {
  for (const id of [...commands.keys()]) if (id.startsWith(`${extensionId}.`)) unregisterCommand(id);
}
