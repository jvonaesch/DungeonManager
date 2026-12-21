import { useWorkspace } from '../workspace/workspaceStore';
import { useDocuments } from '../documents/documentStore';
import { isMarkdownPath } from '../campaign/fs/paths';
import { renderTextForPrint } from './PrintedText';
import { packSheetsForPrint } from './printPack';

/**
 * Printing: the document of the focused tab (any type) is put into `#print-root`, the print stylesheet
 * (`styles/print.css`) shows only that and keeps cards whole on a page, and `window.print()` opens the browser's print
 * dialog, where *Save as PDF* makes the PDF. Data files are copied from their tab as they look (view or edit mode);
 * text files are rendered as in view mode. See docs/ui/Command Palette.md#Printing
 */

/** The focused tab's element and file, when it shows a document: a text file, or a valid data file of any type. */
function activeDocument(): { element: HTMLElement; path: string; text: string | null } | null {
  const panel = useWorkspace.getState().api?.activePanel;
  const path = (panel?.params as { path?: string } | undefined)?.path;
  if (!panel || !path) return null;
  const doc = useDocuments.getState().docs[path];
  if (!doc) return null;
  const markdown = isMarkdownPath(path);
  if (!markdown && doc.parsed?.status !== 'valid') return null;
  const element = panel.view?.content?.element ?? null;
  if (!element) return null;
  return { element, path, text: markdown ? (doc.text ?? '') : null };
}

/** Whether the focused tab shows a document (the condition of the print command). */
export const canPrintDocument = () => activeDocument() !== null;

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
    else if (field instanceof HTMLSelectElement && copy instanceof HTMLSelectElement)
      copy.querySelectorAll('option').forEach((o, j) => o.toggleAttribute('selected', j === field.selectedIndex));
  });
}

/** Prints the focused document; false when the focused tab shows none. */
export function printDocument(): boolean {
  const active = activeDocument();
  if (!active) return false;
  const root = document.createElement('div');
  root.id = 'print-root';
  document.body.append(root);
  let unmount = () => {};
  if (active.text !== null) unmount = renderTextForPrint(root, active.path, active.text);
  else {
    const copy = active.element.cloneNode(true) as HTMLElement;
    copyFieldValues(active.element, copy);
    root.append(copy);
    packSheetsForPrint(root);
  }
  document.body.dataset.printing = '';
  const cleanup = () => {
    unmount();
    root.remove();
    delete document.body.dataset.printing;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  // Let the palette close and the copy render before the print dialog freezes the page.
  requestAnimationFrame(() => window.print());
  return true;
}
