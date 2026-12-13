/**
 * Holding Ctrl (Cmd on a Mac) while dropping copies what is dragged instead of moving it. Only for drags that move
 * by default; drags that always copy ignore the key. See docs/ui/Drag and Drop.md
 */
type Keys = { ctrlKey: boolean; metaKey?: boolean };

/** Whether the modifier for "copy instead of move" is held. */
export function wantsCopy(e: Keys): boolean {
  return e.ctrlKey || !!e.metaKey;
}

/** The drop effect (and so the cursor) of a drag that moves unless Ctrl / Cmd is held. */
export function moveOrCopy(e: Keys): 'move' | 'copy' {
  return wantsCopy(e) ? 'copy' : 'move';
}

/**
 * Whether the drop that is happening copies: the effect that `onDragOver` chose (see `moveOrCopy`) is what the
 * browser reports on the drop.
 */
export function droppedAsCopy(data: Pick<DataTransfer, 'dropEffect'>): boolean {
  return data.dropEffect === 'copy';
}
