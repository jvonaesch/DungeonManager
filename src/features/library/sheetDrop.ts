import { create } from 'zustand';
import type { StatSheet } from '../../types/statSheet';
import { useSettings, type SrdDropDefault } from '../settings/settingsStore';
import { useSheetLibrary } from './sheetLibrary';

/**
 * A library stat sheet dropped on an initiative or party asks what it becomes: a **stat sheet file** (created next to
 * the initiative or party, which then links to it) or an **ad hoc** participant / member that only exists there. SRD
 * creatures can also be **saved to the campaign library** (and added as copies of it), and their popup has the switch
 * *Always do this*, which sets the setting *Dragging SRD entries into files*. The answer comes from the popup
 * `SheetDropDialog`. See docs/ui/Library.md#Dragging entries
 */
export type SheetDropChoice = 'file' | 'adhoc' | 'library';

interface Request {
  name: string;
  /** Public content (SRD, a creature source): offers *Save to the campaign library* and *Always do this*. */
  srd: boolean;
  resolve: (answer: { choice: SheetDropChoice; remember: boolean } | null) => void;
}
export const useSheetDropRequest = create<{ request: Request | null }>(() => ({ request: null }));

function ask(name: string, srd: boolean): Promise<{ choice: SheetDropChoice; remember: boolean } | null> {
  return new Promise((resolve) => {
    useSheetDropRequest.getState().request?.resolve(null);
    useSheetDropRequest.setState({ request: { name, srd, resolve } });
  });
}

/** Opens the popup for a library stat sheet and resolves with the choice (file or ad hoc), or null when cancelled. */
export async function chooseSheetDrop(name: string): Promise<SheetDropChoice | null> {
  return (await ask(name, false))?.choice ?? null;
}

/** The setting value each choice stands for (*Store* keeps it in the initiative or party: ad hoc). */
const SETTING: Record<SheetDropChoice, Exclude<SrdDropDefault, 'ask'>> = {
  file: 'file',
  adhoc: 'card',
  library: 'library',
};

/**
 * What SRD creatures (or those of a game system's creature source) added to an initiative or party become, following
 * the setting *Dragging SRD entries into files*: *File* makes a stat sheet file, *Store* keeps them only in the
 * initiative or party (ad hoc), *Library* saves them to the campaign library (an entry of the same name is kept) and
 * adds copies; *Ask* opens the popup, whose *Always do this* sets the setting. Returns how to add them: `file`, or
 * `adhoc` (also after saving to the library, since a participant cannot link to a library entry); null when cancelled.
 */
export async function chooseSrdSheetDrop(sheets: StatSheet[]): Promise<'file' | 'adhoc' | null> {
  if (!sheets.length) return null;
  const preferred = useSettings.getState().srdDrop;
  let choice: SheetDropChoice | null =
    preferred === 'file' ? 'file' : preferred === 'card' ? 'adhoc' : preferred === 'library' ? 'library' : null;
  if (!choice) {
    const answer = await ask(sheets[0].name, true);
    if (!answer) return null;
    choice = answer.choice;
    if (answer.remember) useSettings.getState().update({ srdDrop: SETTING[choice] });
  }
  if (choice !== 'library') return choice;
  const library = useSheetLibrary.getState();
  const key = (name: string) => name.trim().toLocaleLowerCase();
  for (const sheet of sheets) {
    if (!library.campaign.some((s) => key(s.name) === key(sheet.name))) await library.save('campaign', sheet);
  }
  return 'adhoc';
}
