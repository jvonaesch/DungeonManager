import type { Open5eCategory, Open5eScope } from './open5eApi';
import {
  groupCategories,
  type SrdCategory,
  type SrdCategoryChoice,
  type SrdEditionChoice,
  type SrdGroup,
} from './srdApi';

/**
 * Where an SRD search looks: everything, only the official Wizards of the Coast SRDs (D&D 5e API), one SRD
 * edition, A5e (Open5e) or the other third-party Open5e documents. See docs/ui/SRD Import.md#Sources
 */
export type SrdSource = 'all' | 'official' | '2014' | '2024' | 'a5e' | 'open5e';

export const SOURCE_CHOICES: { value: SrdSource; label: string }[] = [
  { value: 'all', label: 'All sources' },
  { value: 'official', label: 'Official content (SRD 5.1 and 5.2)' },
  { value: '2014', label: '2014 rules (SRD 5.1)' },
  { value: '2024', label: '2024 rules (SRD 5.2)' },
  { value: 'a5e', label: 'A5e (Level Up, Open5e)' },
  { value: 'open5e', label: 'Third-party (Open5e)' },
];

/** The D&D 5e API editions a source searches, or null when it does not search the D&D 5e API. */
export function sourceEdition(source: SrdSource): SrdEditionChoice | null {
  if (source === 'a5e' || source === 'open5e') return null;
  return source === '2014' || source === '2024' ? source : 'all';
}

/** The Open5e documents a source searches, or null for none. */
export function sourceOpen5e(source: SrdSource): Open5eScope | null {
  if (source === 'all') return 'both';
  return source === 'a5e' || source === 'open5e' ? source : null;
}

const OPEN5E_CATEGORIES: Partial<Record<SrdCategory, Open5eCategory>> = {
  feats: 'feats',
  backgrounds: 'backgrounds',
  spells: 'spells',
  monsters: 'creatures',
  equipment: 'items',
  'magic-items': 'magicitems',
};

/** The Open5e categories a search covers (class features and invocations are D&D 5e API only). */
export function open5eCategories(group: SrdGroup, category: SrdCategoryChoice): Open5eCategory[] {
  const categories = category === 'all' ? groupCategories(group) : [category];
  return categories.flatMap((c) => OPEN5E_CATEGORIES[c] ?? []);
}

/** The library category an Open5e category belongs to, for the result line ("Magic items"). */
export function srdCategoryOf(category: Open5eCategory): SrdCategory {
  return (Object.keys(OPEN5E_CATEGORIES) as SrdCategory[]).find((c) => OPEN5E_CATEGORIES[c] === category) ?? 'feats';
}
