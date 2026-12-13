import { useId, useRef, useState, type DragEvent } from 'react';
import { droppedAsCopy, moveOrCopy } from '../workspace/dragCopy';

/**
 * Drag-and-drop reordering of one list of rows (the features, or the spells). Rows are dropped onto each other.
 * With `onCopy`, dropping with Ctrl / Cmd held duplicates the dragged row next to the one it was dropped on instead.
 */
export function useRowReorder(
  count: number,
  onMove: (from: number, to: number) => void,
  onCopy?: (from: number, to: number) => void,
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
      onDragOver: (e: DragEvent) => {
        const from = dragged.current;
        if (from === null || !e.dataTransfer.types.includes(mime)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = onCopy ? moveOrCopy(e) : 'move';
        if (from === index) return setOver(null);
        setOver((cur) => (cur?.index === index ? cur : { index, after: from < index }));
      },
      onDrop: (e: DragEvent) => {
        const from = dragged.current;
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
