import { create } from 'zustand';

/**
 * A library stat sheet dropped on an initiative or party asks what it becomes: a **stat sheet file** (created next to
 * the initiative or party, which then links to it) or an **ad hoc** participant / member that only exists there. The
 * answer comes from the popup `SheetDropDialog`. See docs/ui/Library.md#Dragging entries
 */
export type SheetDropChoice = 'file' | 'adhoc';

interface Request {
  name: string;
  resolve: (choice: SheetDropChoice | null) => void;
}
export const useSheetDropRequest = create<{ request: Request | null }>(() => ({ request: null }));

/** Opens the popup and resolves with the choice, or null when it is cancelled. */
export function chooseSheetDrop(name: string): Promise<SheetDropChoice | null> {
  return new Promise((resolve) => {
    useSheetDropRequest.getState().request?.resolve(null);
    useSheetDropRequest.setState({ request: { name, resolve } });
  });
}
