import { create } from 'zustand';
import { useUi } from '../../app/uiStore';
import { useWorkspace } from '../workspace/workspaceStore';

/**
 * The backlinks list the campaign files that link to a document (see docs/ui/Backlinks.md). `target` is the document
 * they are for: the active document tab (`RightSidebar` follows it). On desktop they live in the right sidebar
 * (`useUi.rightbarOpen`), on phones in a popup (`popupOpen`).
 */
export const useBacklinks = create<{ target: string | null; popupOpen: boolean }>(() => ({
  target: null,
  popupOpen: false,
}));

/** The file of the active tab, when it shows a campaign file. */
export function activeDocumentPath(): string | null {
  const panel = useWorkspace.getState().api?.activePanel;
  return (panel?.params as { path?: string } | undefined)?.path ?? null;
}

/** Shows the backlinks of the active document: opens the right sidebar, on phones the popup. */
export function openBacklinks(): void {
  const target = activeDocumentPath();
  if (target) useBacklinks.setState({ target });
  if (useUi.getState().phone) useBacklinks.setState({ popupOpen: true });
  else useUi.getState().setRightbarOpen(true);
}
