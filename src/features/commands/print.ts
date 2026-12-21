import { useWorkspace } from '../workspace/workspaceStore';
import { useDocuments } from '../documents/documentStore';

/**
 * The most basic print: the stat sheet of the focused tab is copied into `#print-root`, the print stylesheet
 * (`styles/print.css`) shows only that copy, and `window.print()` opens the browser's print dialog, where
 * *Save as PDF* makes the PDF. See docs/ui/Command Palette.md#Printing
 */

/** The element of the focused tab and its file, when the focused tab shows a stat sheet. */
function activeSheet(): { element: HTMLElement; path: string } | null {
  const panel = useWorkspace.getState().api?.activePanel;
  const path = (panel?.params as { path?: string } | undefined)?.path;
  if (!panel || !path) return null;
  const parsed = useDocuments.getState().docs[path]?.parsed;
  if (parsed?.status !== 'valid' || parsed.type !== 'statSheet') return null;
  const element = panel.view?.content?.element ?? null;
  return element ? { element, path } : null;
}

/** Whether the focused tab is a stat sheet (the condition of the print command). */
export const canPrintSheet = () => activeSheet() !== null;

/** Copies the live values of form fields into the copy's attributes, which `cloneNode` does not do. */
function copyFieldValues(from: HTMLElement, to: HTMLElement): void {
  const source = from.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
    'input, textarea, select',
  );
  const target = to.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
    'input, textarea, select',
  );
  source.forEach((field, i) => {
    const copy = target[i];
    if (!copy) return;
    if (field instanceof HTMLInputElement && copy instanceof HTMLInputElement) {
      copy.setAttribute('value', field.value);
      if (field.checked) copy.setAttribute('checked', '');
    } else if (field instanceof HTMLTextAreaElement) copy.textContent = field.value;
  });
}

/** Prints the focused stat sheet; false when the focused tab is not one. */
export function printSheet(): boolean {
  const sheet = activeSheet();
  if (!sheet) return false;
  const root = document.createElement('div');
  root.id = 'print-root';
  const copy = sheet.element.cloneNode(true) as HTMLElement;
  copyFieldValues(sheet.element, copy);
  root.append(copy);
  document.body.append(root);
  document.body.dataset.printing = '';
  const cleanup = () => {
    root.remove();
    delete document.body.dataset.printing;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  // Let the palette close and the copy render before the print dialog freezes the page.
  requestAnimationFrame(() => window.print());
  return true;
}
