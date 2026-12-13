import { useRef, useState, type DragEvent } from 'react';

/**
 * A drop target that takes a copy of what is dragged onto it: a stat sheet's feature list or equipment list taking a
 * feature or item card (or a row of another stat sheet). `type` is the drag data type, `take` gets its text and
 * returns whether it was used. Nothing is accepted while `enabled` is false. See docs/ui/Card Index View.md#Stat sheets
 */
export function useCopyDrop(type: string, enabled: boolean, take: (text: string) => void) {
  const [over, setOver] = useState(false);
  /** A drag that started in this very list (reordering it) is never taken as a copy. */
  const own = useRef(false);
  return {
    over,
    /** Call when a drag starts in this list; it is forgotten when the drag ends. */
    markOwn: () => {
      own.current = true;
      window.addEventListener('dragend', () => (own.current = false), { once: true, capture: true });
    },
    props: {
      onDragOver: (e: DragEvent) => {
        if (!enabled || own.current || !e.dataTransfer.types.includes(type)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setOver(true);
      },
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (e: DragEvent) => {
        setOver(false);
        if (!enabled || own.current || !e.dataTransfer.types.includes(type)) return;
        e.preventDefault();
        take(e.dataTransfer.getData(type));
      },
    },
  };
}
