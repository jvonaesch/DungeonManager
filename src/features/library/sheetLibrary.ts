import { statSheetSchema, type StatSheet } from '../../types/statSheet';
import { createLibraryStore, libraryHelpers, type LibraryConfig } from './libraryStore';

/**
 * Stat sheet library: whole stat sheets saved as templates, with a campaign and a global library like the
 * feature and spell libraries. A library sheet is the start of a new stat sheet file or of initiative
 * participants. See docs/ui/Library.md#Stat sheets
 */
export const SHEET_LIBRARY_FILE = '.dungeon-manager/sheet-library.json';

/**
 * A stat sheet as a template: the play state is reset (full hit points, no temporary ones, no status
 * effects, concentration, death saves or inspiration, all spell slots and resources unused) and the
 * portrait is dropped, since it is a file of one campaign folder.
 */
export function toLibrarySheet(sheet: StatSheet): StatSheet {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { portrait, deathSaves, inspiration, ...rest } = sheet;
  const template: StatSheet = {
    ...rest,
    name: sheet.name.trim(),
    hitPoints: { current: sheet.hitPoints.max, max: sheet.hitPoints.max, temp: 0 },
    statusEffects: [],
    concentration: null,
  };
  if (sheet.spellcasting)
    template.spellcasting = {
      ...sheet.spellcasting,
      slots: sheet.spellcasting.slots.map((s) => ({ ...s, used: 0 })),
    };
  if (sheet.resources) template.resources = sheet.resources.map((r) => ({ ...r, used: 0 }));
  return template;
}

const level = (sheet: StatSheet) => (sheet.classes ?? []).reduce((sum, c) => sum + c.level, 0);

/** "Creature · CR 1/4 · Goblinoid", "Character · Level 3 · Elf", … */
export function sheetSummary(sheet: StatSheet): string {
  const parts: string[] = [sheet.kind === 'creature' ? 'Creature' : 'Character'];
  if (sheet.kind === 'creature' && sheet.challengeRating?.trim()) parts.push(`CR ${sheet.challengeRating.trim()}`);
  if (sheet.kind === 'character' && level(sheet) > 0) parts.push(`Level ${level(sheet)}`);
  if (sheet.race?.trim()) parts.push(sheet.race.trim());
  return parts.join(' · ');
}

const config: LibraryConfig<StatSheet> = {
  file: SHEET_LIBRARY_FILE,
  itemsKey: 'sheets',
  storageName: 'dm-sheet-library',
  noun: 'stat sheet',
  schema: statSheetSchema,
  normalize: toLibrarySheet,
  searchText: (s) => `${s.name} ${sheetSummary(s)} ${(s.classes ?? []).map((c) => c.name).join(' ')}`,
  // A library sheet becomes a file or initiative participants, which hold everything they need.
  copyOnUse: false,
};

const helpers = libraryHelpers(config);
export const upsertSheet = helpers.upsert;
export const hasSheet = helpers.has;
export const searchSheets = helpers.search;
export const parseSheetLibrary = helpers.parse;
export const serializeSheetLibrary = helpers.serialize;

export const useSheetLibrary = createLibraryStore(config);
