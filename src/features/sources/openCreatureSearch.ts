import { extensionActiveNow, useExtensionActive } from '../../systems/campaignSystem';
import { openCreatures, openSrdCreatures, type CreatureRequest } from '../srd/creaturePicker';
import { activeSourcesNow, useCreatureSources } from './creatureSources';

/**
 * The creature search of the open campaign: the D&D 5e SRD when that extension is on, else the creature sources of the
 * game system's extension (Draw Steel's Steel Compendium). See docs/concepts/Creature Sources.md#In the app
 */
export function openCreatureSearch(request: CreatureRequest): void {
  if (extensionActiveNow('dnd5e')) return openSrdCreatures(request);
  if (activeSourcesNow().length) openCreatures(request, 'sources');
}

export interface CreatureSearchInfo {
  available: boolean;
  /** Button text, e.g. `From SRD…`. */
  label: string;
  title: string;
  /** Menu text of a table entry's *New file for entry* list. */
  menuLabel: string;
  /** The library's switch to search the sources inline, e.g. `Search Steel Compendium` (empty for the SRD). */
  searchLabel: string;
}

function describe(srd: boolean, names: string[]): CreatureSearchInfo {
  if (srd)
    return {
      available: true,
      label: 'From SRD…',
      title: 'Import a creature from the D&D 5e SRD',
      menuLabel: 'New Stat Sheet from SRD…',
      searchLabel: '',
    };
  if (names.length === 0) return { available: false, label: '', title: '', menuLabel: '', searchLabel: '' };
  const name = names.length === 1 ? names[0] : 'a creature source';
  return {
    available: true,
    label: names.length === 1 ? `From ${name}…` : 'From a source…',
    title: `Import a creature from ${name}`,
    menuLabel: `New Stat Sheet from ${names.length === 1 ? name : 'a source'}…`,
    searchLabel: names.length === 1 ? `Search ${name}` : 'Search the sources',
  };
}

export function useCreatureSearch(): CreatureSearchInfo {
  const srd = useExtensionActive('dnd5e');
  const sources = useCreatureSources();
  return describe(
    srd,
    sources.map((s) => s.name),
  );
}

export function creatureSearchNow(): CreatureSearchInfo {
  return describe(
    extensionActiveNow('dnd5e'),
    activeSourcesNow().map((s) => s.name),
  );
}
