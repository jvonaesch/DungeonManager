import type { EquipmentItem, PackContent } from '../../types/statSheet';

/** Added with the contents of every unpacked pack (see docs/ui/Stat Sheet View.md#Equipment). */
export const POUCH = 'Pouch';

const key = (name: string) => name.trim().toLocaleLowerCase();

/** Whether an item can be unpacked: it lists its contents, or its name ends in "Pack" (looked up in the SRD). */
export function isPack(item: EquipmentItem): boolean {
  return !!item.contents?.length || /\bpack$/i.test(item.name.trim());
}

/**
 * Replaces one of the pack at `index` with its contents plus a pouch. Items the list already has (same name,
 * not a pack) get the quantity added; new ones take the pack's place. A pack with a quantity above 1 stays
 * with one less.
 */
export function unpackItem(
  items: readonly EquipmentItem[],
  index: number,
  contents: readonly PackContent[] | undefined = items[index]?.contents,
): EquipmentItem[] {
  const pack = items[index];
  if (!pack || !contents?.length) return [...items];
  const count = pack.quantity ?? 1;
  const keep = count > 1;
  const out: EquipmentItem[] = keep
    ? items.map((item, j) => (j === index ? { ...item, quantity: count - 1 } : item))
    : items.filter((_, j) => j !== index);
  const added = contents.some((c) => key(c.name) === key(POUCH))
    ? contents
    : [...contents, { name: POUCH, quantity: 1 }];
  const fresh: EquipmentItem[] = [];
  for (const c of added) {
    const existing = out.findIndex((item) => key(item.name) === key(c.name) && !item.contents?.length);
    if (existing >= 0) {
      const item = out[existing]!;
      out[existing] = { ...item, quantity: (item.quantity ?? 1) + c.quantity };
    } else {
      const same = fresh.find((item) => key(item.name) === key(c.name));
      if (same) same.quantity = (same.quantity ?? 1) + c.quantity;
      else fresh.push({ name: c.name, quantity: c.quantity });
    }
  }
  out.splice(keep ? index + 1 : index, 0, ...fresh);
  return out;
}
