import { create } from 'zustand';
import { useSettings } from '../settings/settingsStore';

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

/**
 * What an SRD creature (or one of a game system's creature source) added to an initiative or party becomes, following
 * the setting *Dragging SRD entries into files*: *File* makes a stat sheet file, *Store* keeps it only in the
 * initiative or party (ad hoc); *Ask*, and *Library*, which a participant cannot link to, open the popup.
 */
export function chooseSrdSheetDrop(name: string): Promise<SheetDropChoice | null> {
  const preferred = useSettings.getState().srdDrop;
  if (preferred === 'file') return Promise.resolve('file');
  if (preferred === 'card') return Promise.resolve('adhoc');
  return chooseSheetDrop(name);
}
