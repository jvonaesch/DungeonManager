import type { Open5eCategory, Open5eScope } from './open5eApi';
import type { SrdCategoryChoice, SrdEditionChoice, SrdGroup } from './srdApi';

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

/** Groups Open5e is searched for; equipment and creatures come from the D&D 5e API only. */
const OPEN5E_GROUPS: readonly SrdGroup[] = ['features', 'spells'];

export const hasOpen5e = (group: SrdGroup) => OPEN5E_GROUPS.includes(group);

/** The source choices of a group: without Open5e only all editions or one ("official" would equal "all"). */
export function sourceChoices(group: SrdGroup): { value: SrdSource; label: string }[] {
  if (hasOpen5e(group)) return SOURCE_CHOICES;
  return [{ value: 'all', label: 'All rules editions' }, ...SOURCE_CHOICES.filter((c) => /^\d/.test(c.value))];
}

/** The remembered source as it applies to a group: Open5e-only sources fall back to all editions. */
export function groupSource(source: SrdSource, group: SrdGroup): SrdSource {
  return sourceChoices(group).some((c) => c.value === source) ? source : 'all';
}

/** The D&D 5e API editions a source searches, or null when it does not search the D&D 5e API. */
export function sourceEdition(source: SrdSource): SrdEditionChoice | null {
  if (source === 'a5e' || source === 'open5e') return null;
  return source === '2014' || source === '2024' ? source : 'all';
}

/** The Open5e documents a source searches in a group, or null for none. */
export function sourceOpen5e(source: SrdSource, group: SrdGroup): Open5eScope | null {
  if (!hasOpen5e(group)) return null;
  if (source === 'all') return 'both';
  return source === 'a5e' || source === 'open5e' ? source : null;
}

/** The Open5e categories a search covers: feats and backgrounds as features, and spells. */
export function open5eCategories(group: SrdGroup, category: SrdCategoryChoice): Open5eCategory[] {
  if (group === 'spells') return ['spells'];
  if (group !== 'features') return [];
  if (category === 'all') return ['feats', 'backgrounds'];
  return category === 'feats' || category === 'backgrounds' ? [category] : [];
}
