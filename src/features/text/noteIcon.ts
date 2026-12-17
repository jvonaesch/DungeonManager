import type { IconName } from '../../icons/icons';

/**
 * The icon of a note's picture while it has no image, by its tags (case ignored). The most specific tag wins:
 * village, town and city before npc before the general location; a note with none of them keeps the text icon.
 * See docs/ui/Text View.md#Picture and tags
 */
const BY_TAG: [string, IconName][] = [
  ['village', 'village'],
  ['town', 'town'],
  ['city', 'city'],
  ['npc', 'npc'],
  ['location', 'pin'],
];

export function noteIcon(tags: readonly string[]): IconName {
  const lower = new Set(tags.map((t) => t.trim().toLocaleLowerCase()));
  return BY_TAG.find(([tag]) => lower.has(tag))?.[1] ?? 'text';
}
