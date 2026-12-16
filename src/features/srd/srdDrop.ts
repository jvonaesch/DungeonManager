import { create } from 'zustand';
import type { CardIndex, Card } from '../../types/cardIndex';
import { newItemFile } from '../../types/item';
import { useCampaign } from '../campaign/campaignStore';
import { dirname } from '../campaign/fs/paths';
import { addCard, featureCard, itemCard, spellCard, statCard } from '../cards/cardEdits';
import { libraryFeatureLink } from '../features/featureLinks';
import { itemFileLink, libraryItemLink } from '../items/itemLinks';
import { libraryLink } from '../spell-list/spellLinks';
import { hasFeature, useFeatureLibrary } from '../library/featureLibrary';
import { itemStats } from '../items/itemFields';
import { hasItem, toLibraryItem, useItemLibrary } from '../library/itemLibrary';
import { hasSpell, useSpellLibrary } from '../library/spellLibrary';
import { useSettings, type SrdDropDefault } from '../settings/settingsStore';
import type { EquipmentItem } from '../../types/statSheet';
import type { SrdEntry } from './SrdSearch';
import type { SrdItem } from './srdApi';

/**
 * What an SRD entry dropped into a card index becomes: a **card** that stores the entry (features, spells, items), a
 * **file** of its own document type (an item file for equipment, a stat sheet for a creature) with a card linked to it,
 * or an entry of the **campaign library** with a card linked to that. The choice comes from the setting
 * `srdDrop`, or from a popup (`SrdDropDialog`). See docs/ui/SRD Import.md#Dragging
 */
export type SrdDropChoice = Exclude<SrdDropDefault, 'ask'>;

/** The ways an entry can be dropped, in the order they are offered. Creatures only exist as stat sheet files. */
export function srdDropChoices(kind: SrdEntry['kind']): SrdDropChoice[] {
  switch (kind) {
    case 'features':
    case 'spells':
      return ['card', 'library'];
    case 'equipment':
      return ['card', 'file', 'library'];
    case 'monsters':
      return ['file'];
  }
}

/** The way to drop without asking: the saved default when this kind supports it, or the only way there is. */
export function srdDropWithoutAsking(kind: SrdEntry['kind'], preferred: SrdDropDefault): SrdDropChoice | null {
  const choices = srdDropChoices(kind);
  if (choices.length === 1) return choices[0];
  return preferred !== 'ask' && choices.includes(preferred) ? preferred : null;
}

/** A name for the entry in the popup. */
export const srdEntryName = (item: SrdEntry): string =>
  item.kind === 'monsters' ? item.entry.sheet.name : item.entry.name;

/** What a drop is waiting for: the answer of the popup. */
interface Request {
  item: SrdEntry;
  resolve: (answer: { choice: SrdDropChoice; remember: boolean } | null) => void;
}
export const useSrdDropRequest = create<{ request: Request | null }>(() => ({ request: null }));

/** Which way to drop: the default, or whatever the popup answers (null when it is cancelled). */
export async function chooseSrdDrop(item: SrdEntry): Promise<SrdDropChoice | null> {
  const direct = srdDropWithoutAsking(item.kind, useSettings.getState().srdDrop);
  if (direct) return direct;
  const answer = await new Promise<{ choice: SrdDropChoice; remember: boolean } | null>((resolve) => {
    useSrdDropRequest.getState().request?.resolve(null);
    useSrdDropRequest.setState({ request: { item, resolve } });
  });
  if (answer?.remember) useSettings.getState().update({ srdDrop: answer.choice });
  return answer?.choice ?? null;
}

/**
 * Adds the dropped entry to a card index the way `choice` says. Returns the changed index (the same one when nothing
 * could be made, e.g. the file could not be written). `at` is where the card goes (default: the end).
 */
export async function dropSrdEntry(
  index: CardIndex,
  path: string,
  item: SrdEntry,
  choice: SrdDropChoice,
  at?: number,
): Promise<CardIndex> {
  const add = (card: Card) => addCard(index, card, at);

  if (choice === 'card') {
    if (item.kind === 'features') return add(featureCard(index, item.entry));
    if (item.kind === 'spells') return add(spellCard(index, item.entry));
    if (item.kind === 'equipment') return add(itemCard(index, withoutDescription(item.entry)));
    return index;
  }

  if (choice === 'library') {
    if (item.kind === 'features') {
      const name = item.entry.name;
      const library = useFeatureLibrary.getState();
      if (!hasFeature(library.campaign, name) && !(await library.save('campaign', item.entry))) return index;
      return add(featureCard(index, { ...item.entry, link: libraryFeatureLink(name) }));
    }
    if (item.kind === 'spells') {
      const name = item.entry.name;
      const library = useSpellLibrary.getState();
      if (!hasSpell(library.campaign, name) && !(await library.save('campaign', item.entry))) return index;
      return add(spellCard(index, { ...item.entry, link: libraryLink(name) }));
    }
    if (item.kind === 'equipment') {
      const entry = toLibraryItem(withoutDescription(item.entry));
      const library = useItemLibrary.getState();
      if (!hasItem(library.campaign, entry.name) && !(await library.save('campaign', entry))) return index;
      return add(itemCard(index, { ...entry, link: libraryItemLink(entry.name) }));
    }
    return index;
  }

  // File: next to the card index.
  const parent = dirname(path);
  const campaign = useCampaign.getState();
  if (item.kind === 'monsters') {
    const created = await campaign.createFileWith(parent, item.entry.sheet.name, item.entry.sheet);
    return created ? add(statCard(index, created, item.entry.sheet)) : index;
  }
  if (item.kind === 'equipment') {
    const { name, notes, contents, ...rest } = withoutDescription(item.entry);
    const file = {
      ...newItemFile(name),
      ...(notes ? { notes } : {}),
      ...(contents?.length ? { contents } : {}),
      ...itemStats(rest),
    };
    const created = await campaign.createFileWith(parent, name, file);
    if (!created) return index;
    return add(itemCard(index, { ...file, link: itemFileLink(created, true) }));
  }
  return index;
}

/** Items of the SRD carry the text of the search result as `description`; items themselves don't. */
function withoutDescription(entry: SrdItem): EquipmentItem {
  const { description: _description, ...rest } = entry;
  void _description;
  return rest;
}
