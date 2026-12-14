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
import {
  addCard,
  featureCard,
  FEATURE_DRAG_TYPE,
  itemCard,
  ITEM_DRAG_TYPE,
  readFeatureDrag,
  readItemDrag,
  spellCard,
  tableCard,
} from '../cards/cardEdits';
import { readSpellDrag, SPELL_DRAG_TYPE, addSpell, listedSpell } from '../spell-list/spellListEdits';
import { readTableDrag, TABLE_DRAG_TYPE, addTable, copyTable } from '../tables/tableEdits';
import type { Tables } from '../../types/tables';
import type { SpellList } from '../../types/spellList';
import type { StatSheet } from '../../types/statSheet';
import type { Feature, Spell, EquipmentItem } from '../../types/statSheet';
import type { RollTable } from '../../types/tables';
import type { Card } from '../../types/cardIndex';
import { LIBRARY_SHEET_DRAG_TYPE, readLibrarySheetDrag } from '../library/libraryFiles';
import { chooseSheetDrop } from '../library/sheetDrop';
import { participantsFromTemplate, addParticipants } from '../initiative/turnOrder';
import { dirname } from '../campaign/fs/paths';
import { membersFromTemplate } from '../party/partyMembers';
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
  /** Stat sheets dragged out of the library (templates: no file yet). */
  templates?: StatSheet[];
  /** Features, items, spells and tables dragged out of the library, a card index, a stat sheet, ... (copied). */
  things?: { features: Feature[]; items: EquipmentItem[]; spells: Spell[]; tables: RollTable[] };
}

const THING_TYPES = [FEATURE_DRAG_TYPE, ITEM_DRAG_TYPE, SPELL_DRAG_TYPE, TABLE_DRAG_TYPE];

/** Whether a drag carries sidebar files, a party member card, or a feature, item, spell or table. */
export const carriesSheets = (types: readonly string[]) =>
  types.includes(DRAG_TYPE) ||
  types.includes(MEMBER_DRAG_TYPE) ||
  types.includes(LIBRARY_SHEET_DRAG_TYPE) ||
  THING_TYPES.some((t) => types.includes(t));

/**
 * Whether a file of this type can hold what the drag carries: sheets, parties and members go into initiatives,
 * parties and card indexes; features, items, spells and tables into card indexes; items, features and spells into stat
 * sheets; spells into spell lists; tables into tables files.
 */
export const takesDrops = (type: DataFileType | null | undefined, types: readonly string[]): boolean => {
  const has = (t: string) => types.includes(t);
  const files = has(DRAG_TYPE) || has(MEMBER_DRAG_TYPE) || has(LIBRARY_SHEET_DRAG_TYPE);
  switch (type) {
    case 'initiative':
    case 'party':
      return files;
    case 'cardIndex':
      return files || THING_TYPES.some(has);
    case 'statSheet':
      return has(FEATURE_DRAG_TYPE) || has(ITEM_DRAG_TYPE) || has(SPELL_DRAG_TYPE);
    case 'spellList':
      return has(SPELL_DRAG_TYPE);
    case 'tables':
      return has(TABLE_DRAG_TYPE);
    default:
      return false;
  }
};

export function readDropPayload(data: Pick<DataTransfer, 'types' | 'getData'>): DropPayload {
  const read = <T>(type: string, reader: (text: string) => T | null): T | null =>
    data.types.includes(type) ? reader(data.getData(type)) : null;
  const feature = read(FEATURE_DRAG_TYPE, readFeatureDrag);
  const item = read(ITEM_DRAG_TYPE, readItemDrag);
  const spell = read(SPELL_DRAG_TYPE, readSpellDrag);
  const table = read(TABLE_DRAG_TYPE, readTableDrag);
  return {
    paths: data.types.includes(DRAG_TYPE) ? draggedPaths(data) : [],
    member: data.types.includes(MEMBER_DRAG_TYPE) ? readMemberDrag(data.getData(MEMBER_DRAG_TYPE)) : null,
    templates: read(LIBRARY_SHEET_DRAG_TYPE, readLibrarySheetDrag)
      ? [read(LIBRARY_SHEET_DRAG_TYPE, readLibrarySheetDrag)!]
      : [],
    things: {
      features: feature ? [feature.feature] : [],
      items: item ? [item.item] : [],
      spells: spell ? [spell.spell as Spell] : [],
      tables: table ? [table.table] : [],
    },
  };
}

/** The card index with the dragged features, items, spells and tables added as cards. */
function addThingCards(index: CardIndex, things: NonNullable<DropPayload['things']>): CardIndex {
  let next = index;
  const add = (card: Card) => (next = addCard(next, card));
  for (const f of things.features) add(featureCard(next, f));
  for (const i of things.items) add(itemCard(next, i));
  for (const s of things.spells) add(spellCard(next, s));
  for (const t of things.tables) add(tableCard(next, t));
  return next;
}

/** A stat sheet with the dragged features, items and spells appended (copies, links to other files dropped). */
function addThingsToSheet(sheet: StatSheet, things: NonNullable<DropPayload['things']>): StatSheet {
  const strip = <T extends { link?: unknown }>(x: T): T => {
    const { link: _link, ...rest } = x;
    void _link;
    return rest as T;
  };
  const next: StatSheet = { ...sheet };
  if (things.features.length) next.features = [...sheet.features, ...things.features.map(strip)];
  if (things.items.length)
    next.equipment = [
      ...(sheet.equipment ?? []),
      ...things.items.map((i) => ({ ...strip(i), quantity: i.quantity ?? 1 })),
    ];
  if (things.spells.length) {
    const spells = things.spells.map(({ id: _id, prepared: _prepared, ...rest }: Spell & { id?: string }) => {
      void _id;
      void _prepared;
      return strip(rest) as Spell;
    });
    next.spellcasting = {
      ...(sheet.spellcasting ?? { ability: 'int', slots: [], spells: [] }),
      spells: [...(sheet.spellcasting?.spells ?? []), ...spells],
    } as StatSheet['spellcasting'];
  }
  return next;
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

/** Adds what was dropped to the file at `target` and saves it. */
export async function dropIntoFile(target: string, payload: DropPayload): Promise<void> {
  const campaign = useCampaign.getState();
  const fs = campaign.fs;
  if (!fs?.writable) return;
  const docs = useDocuments.getState();
  const wasOpen = !!docs.docs[target];
  // Library stat sheets: a file is made next to the target (a card index always links to one), or they stay ad hoc.
  let templates = payload.templates ?? [];
  const ownPaths: string[] = [];
  if (templates.length) {
    await docs.load(target);
    const type = useDocuments.getState().docs[target]?.parsed;
    if (!wasOpen) await useDocuments.getState().unload(target);
    const cardIndex = type?.status === 'valid' && type.type === 'cardIndex';
    const choice = cardIndex ? 'file' : type?.status === 'valid' ? await chooseSheetDrop(templates[0].name) : null;
    if (type?.status === 'valid' && !choice) return;
    if (choice === 'file') {
      for (const sheet of templates) {
        const path = await campaign.createFileWith(dirname(target), sheet.name, sheet);
        if (path) ownPaths.push(path);
      }
      templates = [];
    }
  }
  await docs.load(target);
  const parsed = useDocuments.getState().docs[target]?.parsed;
  const types = [
    ...(payload.paths.length || payload.member ? [DRAG_TYPE] : []),
    ...(payload.templates?.length ? [LIBRARY_SHEET_DRAG_TYPE] : []),
    ...(payload.things?.features.length ? [FEATURE_DRAG_TYPE] : []),
    ...(payload.things?.items.length ? [ITEM_DRAG_TYPE] : []),
    ...(payload.things?.spells.length ? [SPELL_DRAG_TYPE] : []),
    ...(payload.things?.tables.length ? [TABLE_DRAG_TYPE] : []),
  ];
  if (parsed?.status !== 'valid' || !takesDrops(parsed.type, types)) {
    if (!wasOpen) await useDocuments.getState().unload(target);
    return campaign.setError(
      'This file cannot hold what was dropped. Stat sheets and parties can only be dropped onto an initiative, a party or a card index; features, items, spells and tables onto the files that hold them.',
    );
  }
  const things = payload.things;
  const save = async (text: string) => {
    useDocuments.getState().setText(target, text);
    if (!wasOpen) {
      await useDocuments.getState().save(target);
      await useDocuments.getState().unload(target);
    }
  };
  if (parsed.type === 'statSheet' && things) {
    return save(serializeDataFile(addThingsToSheet(parsed.data as StatSheet, things)));
  }
  if (parsed.type === 'spellList' && things) {
    let list = parsed.data as SpellList;
    for (const s of things.spells) list = addSpell(list, listedSpell(list, s));
    return save(serializeDataFile(list));
  }
  if (parsed.type === 'tables' && things) {
    let file = parsed.data as Tables;
    for (const t of things.tables) file = addTable(file, copyTable(file, t));
    return save(serializeDataFile(file));
  }
  if (parsed.type === 'cardIndex') {
    // A card index takes any file as a card (stat sheets as stat cards), and a party member's sheet.
    const folders = new Set(listFolders(campaign.tree));
    const paths = payload.paths.filter((p) => p !== target && !folders.has(p) && !isPicture(p)).concat(ownPaths);
    if (payload.member?.member.statSheet) paths.push(payload.member.member.statSheet);
    const data = parsed.data as CardIndex;
    const withThings = things ? addThingCards(data, things) : data;
    const next = await addFileCards(withThings, paths);
    if (next !== data) useDocuments.getState().setText(target, serializeDataFile(next));
    if (!wasOpen) {
      await useDocuments.getState().save(target);
      await useDocuments.getState().unload(target);
    }
    return;
  }
  if (parsed.type !== 'initiative' && parsed.type !== 'party') return;
  const { entries, error } = await readDroppedFiles(
    fs,
    [...payload.paths.filter((p) => p !== target), ...ownPaths],
    target,
  );
  const member = payload.member;
  if (member && !(parsed.type === 'party' && member.party === target)) {
    const sheet = member.member.statSheet ? await readSheet(fs, member.member.statSheet) : null;
    entries.push({ kind: 'member', member: member.member, ...(sheet ? { sheet } : {}) });
  }
  if (error) campaign.setError(error);
  const data = parsed.data as Initiative | Party;
  let next = withDroppedEntries(parsed.type, data, entries);
  for (const sheet of templates)
    next =
      parsed.type === 'initiative'
        ? addParticipants(next as Initiative, participantsFromTemplate(next as Initiative, sheet, 1))
        : addMembers(next as Party, membersFromTemplate(sheet, 1));
  if (next !== data) useDocuments.getState().setText(target, serializeDataFile(next));
  if (!wasOpen) {
    await useDocuments.getState().save(target);
    await useDocuments.getState().unload(target);
  }
}
