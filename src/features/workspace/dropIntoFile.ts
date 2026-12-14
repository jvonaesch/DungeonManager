import { parseDataFile, serializeDataFile, type DataFileType } from '../../types/dataFile';
import type { Initiative } from '../../types/initiative';
import type { CardIndex } from '../../types/cardIndex';
import type { Party } from '../../types/party';
import { draggedPaths, DRAG_TYPE } from '../campaign/actions';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';
import { addFileCards, listFolders } from '../cards/addFileCards';
import { addDroppedEntries } from '../initiative/droppedEntries';
import { isPicture } from '../text/editorWidgets';
import { readDroppedFiles, readSheet, type DroppedEntry } from '../party/partyFiles';
import { addMembers, memberFromSheet, MEMBER_DRAG_TYPE, readMemberDrag, type MemberDrag } from '../party/partyMembers';

/**
 * Dropping files, stat sheets, parties and party members onto an initiative, party or card index that is not the view under the
 * pointer: its tab header or its row in the sidebar. They are added exactly like a drop on the open view (sheets,
 * all members of a party, a single member card), and the file is saved. See docs/ui/Window Layout.md#Sidebar
 */

/** What was dragged, read while the drop event is still running (DataTransfer is empty afterwards). */
export interface DropPayload {
  paths: string[];
  member: MemberDrag | null;
}

/** Whether a drag carries sidebar files or a party member card. */
export const carriesSheets = (types: readonly string[]) =>
  types.includes(DRAG_TYPE) || types.includes(MEMBER_DRAG_TYPE);

/** File types that take dropped sheets and members. */
export const takesDrops = (type: DataFileType | null | undefined): type is 'initiative' | 'party' | 'cardIndex' =>
  type === 'initiative' || type === 'party' || type === 'cardIndex';

export function readDropPayload(data: Pick<DataTransfer, 'types' | 'getData'>): DropPayload {
  return {
    paths: data.types.includes(DRAG_TYPE) ? draggedPaths(data) : [],
    member: data.types.includes(MEMBER_DRAG_TYPE) ? readMemberDrag(data.getData(MEMBER_DRAG_TYPE)) : null,
  };
}

/** The initiative or party with the dropped entries added (the same object when nothing was added). */
export function withDroppedEntries<T extends Initiative | Party>(
  type: 'initiative' | 'party',
  data: T,
  entries: DroppedEntry[],
): T {
  if (type === 'initiative') return addDroppedEntries(data as Initiative, entries) as T;
  const members = entries.map((e) => (e.kind === 'sheet' ? memberFromSheet(e.path, e.sheet) : e.member));
  return addMembers(data as Party, members) as T;
}

/** The type of a data file as far as it is known without reading it: from an open document. */
export function openFileType(path: string): DataFileType | null | undefined {
  const parsed = useDocuments.getState().docs[path]?.parsed;
  if (!parsed) return undefined;
  return parsed.status === 'unknown' ? null : parsed.type;
}

const probed = new Map<string, { lastModified: number; type: DataFileType | null }>();

/**
 * The type of a file in the sidebar, for highlighting drop targets: known at once for open files, otherwise read in
 * the background on the first drag over it (`undefined` until then) and remembered per modification time.
 */
export function sidebarFileType(path: string, lastModified: number): DataFileType | null | undefined {
  const open = openFileType(path);
  if (open !== undefined) return open;
  const known = probed.get(path);
  if (known && known.lastModified === lastModified) return known.type;
  const fs = useCampaign.getState().fs;
  const pending = known?.lastModified === -1;
  if (fs && !pending) {
    probed.set(path, { lastModified: -1, type: null });
    void fs
      .readText(path)
      .then(({ text }) => {
        const parsed = parseDataFile(text);
        probed.set(path, { lastModified, type: parsed.status === 'unknown' ? null : parsed.type });
      })
      .catch(() => probed.delete(path));
  }
  return undefined;
}

/** Adds what was dropped to the initiative or party at `target` and saves it. */
export async function dropIntoFile(target: string, payload: DropPayload): Promise<void> {
  const campaign = useCampaign.getState();
  const fs = campaign.fs;
  if (!fs?.writable) return;
  const docs = useDocuments.getState();
  const wasOpen = !!docs.docs[target];
  await docs.load(target);
  const parsed = useDocuments.getState().docs[target]?.parsed;
  if (parsed?.status !== 'valid' || !takesDrops(parsed.type)) {
    if (!wasOpen) await useDocuments.getState().unload(target);
    return campaign.setError(
      'Stat sheets and parties can only be dropped onto an initiative, a party or a card index.',
    );
  }
  if (parsed.type === 'cardIndex') {
    // A card index takes any file as a card (stat sheets as stat cards), and a party member's sheet.
    const folders = new Set(listFolders(campaign.tree));
    const paths = payload.paths.filter((p) => p !== target && !folders.has(p) && !isPicture(p));
    if (payload.member?.member.statSheet) paths.push(payload.member.member.statSheet);
    const data = parsed.data as CardIndex;
    const next = await addFileCards(data, paths);
    if (next !== data) useDocuments.getState().setText(target, serializeDataFile(next));
    if (!wasOpen) {
      await useDocuments.getState().save(target);
      await useDocuments.getState().unload(target);
    }
    return;
  }
  const { entries, error } = await readDroppedFiles(
    fs,
    payload.paths.filter((p) => p !== target),
    target,
  );
  const member = payload.member;
  if (member && !(parsed.type === 'party' && member.party === target)) {
    const sheet = member.member.statSheet ? await readSheet(fs, member.member.statSheet) : null;
    entries.push({ kind: 'member', member: member.member, ...(sheet ? { sheet } : {}) });
  }
  if (error) campaign.setError(error);
  const data = parsed.data as Initiative | Party;
  const next = withDroppedEntries(parsed.type, data, entries);
  if (next !== data) useDocuments.getState().setText(target, serializeDataFile(next));
  if (!wasOpen) {
    await useDocuments.getState().save(target);
    await useDocuments.getState().unload(target);
  }
}
