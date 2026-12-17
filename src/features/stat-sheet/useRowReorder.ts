import { useId, useRef, useState, type DragEvent } from 'react';
import { droppedAsCopy, moveOrCopy } from '../workspace/dragCopy';

/**
 * Drag-and-drop reordering of one list of rows (the features, or the spells). Rows are dropped onto each other.
 * With `onCopy`, dropping with Ctrl / Cmd held duplicates the dragged row next to the one it was dropped on instead.
 * With `external`, things dragged from elsewhere (a card, another sheet, the library) can be dropped between the rows:
 * a line shows where they land, `take` gets the drag data type, its text and the index to insert at.
 * See docs/ui/Drag and Drop.md#Between the rows
 */
export function useRowReorder(
  count: number,
  onMove: (from: number, to: number) => void,
  onCopy?: (from: number, to: number) => void,
  external?: { types: readonly string[]; enabled?: boolean; take: (type: string, text: string, at: number) => void },
) {
  const group = useId();
  const dragged = useRef<number | null>(null);
  const [over, setOver] = useState<{ index: number; after: boolean } | null>(null);
  const mime = `application/x-dm-row-${group.replace(/[^a-z0-9]/gi, '')}`;

  function end() {
    dragged.current = null;
    setOver(null);
  }

  return {
    /** Props for the menu button, which doubles as the drag handle of row `index`. */
    handleProps: (index: number) => ({
      draggable: count > 1,
      onDragStart: (e: DragEvent) => {
        dragged.current = index;
        e.dataTransfer.effectAllowed = onCopy ? 'copyMove' : 'move';
        e.dataTransfer.setData(mime, String(index));
        const row = (e.currentTarget as HTMLElement).closest('li');
        if (row) e.dataTransfer.setDragImage(row, 16, 16);
      },
      onDragEnd: end,
    }),
    /** Props for the row element itself (the drop target). */
    rowProps: (index: number) => ({
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setOver((cur) => (cur?.index === index ? null : cur));
      },
      onDragOver: (e: DragEvent) => {
        const from = dragged.current;
        const type = from === null ? external?.types.find((t) => e.dataTransfer.types.includes(t)) : undefined;
        if (type && external?.enabled !== false) {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'copy';
          const after = afterMiddle(e);
          setOver((cur) => (cur?.index === index && cur.after === after ? cur : { index, after }));
          return;
        }
        if (from === null || !e.dataTransfer.types.includes(mime)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = onCopy ? moveOrCopy(e) : 'move';
        if (from === index) return setOver(null);
        setOver((cur) => (cur?.index === index ? cur : { index, after: from < index }));
      },
      onDrop: (e: DragEvent) => {
        const from = dragged.current;
        const type = from === null ? external?.types.find((t) => e.dataTransfer.types.includes(t)) : undefined;
        if (type && external && external.enabled !== false) {
          e.preventDefault();
          e.stopPropagation();
          const after = afterMiddle(e);
          setOver(null);
          // The section and the sheet never see this drop (it stops here), so their outlines would stay: tell them the
          // drag left.
          const row = e.currentTarget as HTMLElement;
          for (const el of [row.closest('.card, .spells'), row.closest('.sheet')])
            el?.dispatchEvent(new Event('dragleave', { bubbles: true }));
          external.take(type, e.dataTransfer.getData(type), index + (after ? 1 : 0));
          return;
        }
        if (from === null || !e.dataTransfer.types.includes(mime)) return;
        e.preventDefault();
        end();
        if (onCopy && droppedAsCopy(e.dataTransfer)) onCopy(from, index);
        else if (from !== index) onMove(from, index);
      },
    }),
    /** Class for the row: a line where the dragged row would land, and a faded dragged row. */
    rowClass: (index: number) => (over?.index === index ? (over.after ? ' row--drop-after' : ' row--drop-before') : ''),
  };
}

/** The pointer is in the lower half of the row it is over. */
function afterMiddle(e: DragEvent): boolean {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  return e.clientY > rect.top + rect.height / 2;
}
