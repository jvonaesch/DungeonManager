import { registerCommand } from './registry';
import { openSettings } from '../settings/openSettings';
import { canPrintSheet, printSheet } from './print';

/** The commands of the core. Imported once by `main.tsx` (and by tests that need them). See docs/ui/Command Palette.md#Commands */
export function registerBuiltinCommands(): void {
  registerCommand({
    id: 'print.sheet',
    title: 'Print or save as PDF: stat sheet',
    shortcut: 'Ctrl+P',
    when: canPrintSheet,
    run: () => void printSheet(),
  });
  registerCommand({
    id: 'app.settings',
    title: 'Open settings',
    run: openSettings,
  });
}
