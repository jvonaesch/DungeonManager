import type { IconName } from '../../icons/icons';

/**
 * The optional stat fields of an item (damage, armor class, range, cost, weight, rarity) and its tags. They are linked
 * content like the notes: a synced item shows its source's. See docs/ui/Item Fields.md
 */
export const ITEM_RARITIES = ['common', 'uncommon', 'rare', 'very rare', 'legendary', 'artifact'] as const;

export type ItemTextKey = 'damage' | 'armorClass' | 'range' | 'cost' | 'weight';
export type ItemFieldKey = ItemTextKey | 'rarity';

export interface ItemFieldInfo {
  key: ItemFieldKey;
  label: string;
  icon: IconName;
  placeholder: string;
}

/** In display order. */
export const ITEM_FIELDS: readonly ItemFieldInfo[] = [
  { key: 'damage', label: 'Damage', icon: 'sword', placeholder: '1d8 slashing' },
  { key: 'armorClass', label: 'Armor class', icon: 'shield', placeholder: '14 + Dex (max 2)' },
  { key: 'range', label: 'Range', icon: 'eye', placeholder: '80/320' },
  { key: 'rarity', label: 'Rarity', icon: 'star', placeholder: 'Rarity' },
  { key: 'cost', label: 'Cost', icon: 'coin', placeholder: '15 gp' },
  { key: 'weight', label: 'Weight', icon: 'download', placeholder: '3 lb.' },
];

/** The fields a link copies from its source besides name, notes and contents. */
export const ITEM_STAT_KEYS = ['damage', 'armorClass', 'range', 'cost', 'weight', 'rarity', 'tags'] as const;

/** The optional stat fields and tags of an item (plain strings, see `equipmentItemSchema`). */
export interface ItemStats {
  damage?: string;
  armorClass?: string;
  range?: string;
  cost?: string;
  weight?: string;
  rarity?: string;
  tags?: string[];
}
type Stats = ItemStats;

/** The rarity in `ITEM_RARITIES` the item has (case and spacing ignored), or undefined. */
export function rarityOf(item: Pick<ItemStats, 'rarity'>): (typeof ITEM_RARITIES)[number] | undefined {
  const wanted = item.rarity
    ?.trim()
    .toLocaleLowerCase()
    .replace(/[-_\s]+/g, ' ');
  return ITEM_RARITIES.find((r) => r === wanted);
}

/** Finds a rarity word in text such as "Ring, very rare (requires attunement)". Longest names first. */
export function rarityInText(text: string): string | undefined {
  const lower = text.toLocaleLowerCase();
  return [...ITEM_RARITIES].sort((a, b) => b.length - a.length).find((r) => new RegExp(`\\b${r}\\b`).test(lower));
}

/** The tag a weapon property becomes: its name without detail, lower case ("Versatile (1d10)" -> "versatile"). */
export function propertyTag(property: string): string {
  return property
    .replace(/\s*\(.*$/, '')
    .trim()
    .toLocaleLowerCase();
}

/** `tags` joined without empty or repeated ones (case ignored), or undefined when none is left. */
export function joinTags(...lists: (readonly string[] | undefined)[]): string[] | undefined {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of lists.flatMap((l) => l ?? [])) {
    const tag = t.trim();
    if (tag && !seen.has(tag.toLocaleLowerCase())) {
      seen.add(tag.toLocaleLowerCase());
      out.push(tag);
    }
  }
  return out.length ? out : undefined;
}

/** The stat fields and tags of an item, without empty ones. */
export function itemStats(item: Stats): Stats {
  const out: Stats = {};
  for (const { key } of ITEM_FIELDS) {
    const v = item[key]?.trim();
    if (v) out[key] = v;
  }
  const tags = item.tags?.map((t) => t.trim()).filter(Boolean);
  if (tags?.length) out.tags = tags;
  return out;
}

/** `[label, value]` rows of the stat fields an item has, for plain displays (library preview). */
export function itemStatRows(item: Stats): [string, string][] {
  const stats = itemStats(item);
  const rows = ITEM_FIELDS.flatMap((f) => (stats[f.key] ? [[f.label, stats[f.key]!] as [string, string]] : []));
  if (stats.tags) rows.push(['Tags', stats.tags.join(', ')]);
  return rows;
}
