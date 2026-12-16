import { useEffect, useState } from 'react';
import type { MenuEntry } from '../../app/menu/menuStore';
import type { Feature, Spell } from '../../types/statSheet';
import { useCampaign } from '../campaign/campaignStore';
import { displayName } from '../campaign/fs/paths';
import { FEATURE_LINKED_FIELDS, featureCardLink } from '../features/featureLinks';
import { LINKED_FIELDS, listLink } from '../spell-list/spellLinks';
import { findSameNameCard } from './fileSearch';

export interface CardMatch {
  file: string;
  card: string;
}

/**
 * The card of a card index with the same name, by lower-cased name, for each unlinked spell or feature `names` lists
 * (for the *Link to card* entry of a right-click menu). Looked up lazily when the names or the campaign's files change.
 */
export function useSameNameCards(kind: 'spells' | 'features', names: readonly string[]): Record<string, CardMatch> {
  const tree = useCampaign((s) => s.tree);
  const key = [...new Set(names.map((n) => n.trim().toLocaleLowerCase()).filter(Boolean))].sort().join('\n');
  const [found, setFound] = useState<Record<string, CardMatch>>({});
  useEffect(() => {
    let live = true;
    void (async () => {
      const next: Record<string, CardMatch> = {};
      for (const name of key ? key.split('\n') : []) {
        const hit = await findSameNameCard(kind, name);
        if (hit) next[name] = hit;
      }
      if (live) setFound(next);
    })();
    return () => {
      live = false;
    };
  }, [kind, key, tree]);
  return found;
}

const label = (what: string, name: string, file: string) => `Link to ${what} card “${name}” in ${displayName(file)}`;

/** The entry that links an unlinked spell to the spell card with its name; the spell follows the card. */
export function spellCardEntries<T extends Pick<Spell, 'name' | 'link'>>(
  spell: T,
  match: CardMatch | undefined,
  apply: (next: T) => void,
): MenuEntry[] {
  if (!match || spell.link) return [];
  return [
    {
      label: label('spell', spell.name, match.file),
      icon: 'cards',
      onSelect: () => {
        const base = Object.fromEntries(LINKED_FIELDS.map((f) => [f, undefined]));
        apply({ ...spell, ...base, name: spell.name, link: listLink(match.file, match.card) } as T);
      },
    },
  ];
}

/** The entry that links an unlinked feature to the feature card with its name; the feature follows the card. */
export function featureCardEntries<T extends Pick<Feature, 'name' | 'link'>>(
  feature: T,
  match: CardMatch | undefined,
  apply: (next: T) => void,
): MenuEntry[] {
  if (!match || feature.link) return [];
  return [
    {
      label: label('feature', feature.name, match.file),
      icon: 'cards',
      onSelect: () => {
        const base = Object.fromEntries(FEATURE_LINKED_FIELDS.map((f) => [f, undefined]));
        // `description` is required by the stat sheet schema, so a linked feature keeps an empty one.
        apply({
          ...feature,
          ...base,
          name: feature.name,
          description: '',
          link: featureCardLink(match.file, match.card),
        } as T);
      },
    },
  ];
}
