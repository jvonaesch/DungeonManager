/** Dragging the chips of a stat sheet's proficiencies & languages (reorder, or copy to another sheet). */
export const TAG_DRAG_TYPE = 'application/x-dungeon-manager-tag';

export interface TagDrag {
  /** The file the chip comes from. */
  file: string;
  /** The list it comes from ("Proficiencies"); a chip only lands in a list of the same name. */
  label: string;
  item: string;
}

export function readTagDrag(raw: string): TagDrag | null {
  try {
    const value = JSON.parse(raw) as Partial<TagDrag>;
    return typeof value.file === 'string' && typeof value.label === 'string' && typeof value.item === 'string'
      ? { file: value.file, label: value.label, item: value.item }
      : null;
  } catch {
    return null;
  }
}

/**
 * The list after dropping `drag` right after the chip at `after` (-1: at the start). Within the same file the chip
 * moves; from another file it is copied in (nothing happens when the list has it already). Null: no change.
 */
export function dropTag(items: string[], after: number, drag: TagDrag, file: string): string[] | null {
  const from = items.indexOf(drag.item);
  if (drag.file !== file) {
    if (from >= 0) return null;
    return [...items.slice(0, after + 1), drag.item, ...items.slice(after + 1)];
  }
  if (from < 0) return null;
  const rest = items.filter((_, i) => i !== from);
  const at = after >= from ? after : after + 1;
  const next = [...rest.slice(0, at), drag.item, ...rest.slice(at)];
  return next.every((v, i) => v === items[i]) ? null : next;
}
