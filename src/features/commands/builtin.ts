import { registerCommand } from './registry';
import { openSettings } from '../settings/openSettings';
import { registerAppCommands } from './appCommands';
import { canPrintDocument, printDocument } from './print';
import { activeDocumentPath, openBacklinks } from '../backlinks/backlinksStore';

/** The commands of the core. Imported once by `main.tsx` (and by tests that need them). See docs/ui/Command Palette.md#Commands */
export function registerBuiltinCommands(): void {
  registerCommand({
    id: 'print.document',
    title: 'Print or save as PDF',
    shortcut: 'Ctrl+P',
    when: canPrintDocument,
    run: () => void printDocument(),
  });
  registerCommand({
    id: 'app.backlinks',
    title: 'Show backlinks',
    when: () => activeDocumentPath() !== null,
    run: openBacklinks,
  });
  registerCommand({
    id: 'app.settings',
    title: 'Open settings',
    run: openSettings,
  });
  registerAppCommands();
}
