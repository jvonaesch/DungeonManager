import { useRef, useState, type DragEvent } from 'react';
import type { StatSheet } from '../../types/statSheet';
import { readDropPayload } from '../workspace/dropIntoFile';
import { SRD_DRAG_TYPE, readSrdDrag } from '../srd/srdDrag';
import { chooseSrdDrop, srdThing } from '../srd/srdDrop';
import { dirname } from '../campaign/fs/paths';
import { markAttackTaken } from './attackDrag';
import { addThingsToSheet, insertThingIntoSheet, sheetKinds, type SheetKind } from './sheetDrop';

/**
 * A stat sheet as a drop target on the whole (not one of its sections): anything it has a section for, dragged over
 * the body, outlines every section that takes it (`data-drag-kinds` on the sheet, `data-accepts` on the cards, see
 * stat-sheet.css) and lands in the section of its own kind when dropped. Sections that take the drag themselves
 * (they prevent the default first) keep their own outline and drop. Public content (SRD) follows the dragging
 * setting, or asks, wherever on the sheet it is dropped, except on the attacks, which turn weapons into attacks.
 * See docs/ui/Drag and Drop.md
 */
export function useSheetBodyDrop(
  path: string,
  sheet: StatSheet,
  live: boolean,
  set: (patch: Partial<StatSheet>) => void,
) {
  const [kinds, setKinds] = useState<SheetKind[]>([]);
  /** A drag that started inside this sheet (reordering) is never taken as a drop on its body. */
  const own = useRef(false);
  const clear = () => setKinds((k) => (k.length ? [] : k));

  /** Writes the sections that changed. */
  const apply = (next: StatSheet) =>
    set({
      features: next.features,
      equipment: next.equipment,
      spellcasting: next.spellcasting,
      attacks: next.attacks,
      proficiencies: next.proficiencies,
    });

  const props = {
    onDragStart: () => {
      own.current = true;
      // The dragged row may be gone when the drag ends (a moved attack leaves), so no element sees `dragend`.
      window.addEventListener('dragend', () => (own.current = false), { once: true, capture: true });
    },
    onDragEnd: () => {
      own.current = false;
      clear();
    },
    onDragOver: (e: DragEvent) => {
      if (!live || own.current || e.defaultPrevented) return clear();
      const found = sheetKinds(e.dataTransfer.types);
      if (!found.length) return clear();
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setKinds((prev) => (prev.length === found.length && prev.every((k, i) => k === found[i]) ? prev : found));
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) clear();
    },
    // Public content is decided here, before a section copies it as it is.
    onDropCapture: (e: DragEvent) => {
      if (!live || own.current || !e.dataTransfer.types.includes(SRD_DRAG_TYPE)) return;
      if (e.target instanceof Element && e.target.closest('[data-accepts~="attack"]')) return;
      const srd = readSrdDrag(e.dataTransfer.getData(SRD_DRAG_TYPE));
      if (!srd || srd.kind === 'monsters') return;
      // Dropped on a row of a list: between its rows, like other things (see useRowReorder).
      const row = e.target instanceof Element ? e.target.closest('[data-row]') : null;
      const [rowKind, rowIndex] = (row?.getAttribute('data-row') ?? '').split(':');
      const rect = row?.getBoundingClientRect();
      const at = rect ? Number(rowIndex) + (e.clientY > rect.top + rect.height / 2 ? 1 : 0) : -1;
      e.preventDefault();
      e.stopPropagation();
      clear();
      // The sections never see this drop, so they would keep their outline (they reset it on a drop or when the
      // pointer leaves): tell them the drag left.
      e.currentTarget
        .querySelectorAll('.card, .spells')
        .forEach((el) => el.dispatchEvent(new Event('dragleave', { bubbles: true })));
      void (async () => {
        const choice = await chooseSrdDrop(srd);
        const made = choice && (await srdThing(srd, choice, dirname(path)));
        if (!made) return;
        const kind = made.feature ? 'feature' : made.item ? 'item' : made.spell ? 'spell' : '';
        if (at >= 0 && kind === rowKind) return apply(insertThingIntoSheet(sheet, made, at));
        apply(
          addThingsToSheet(
            sheet,
            {
              features: made.feature ? [made.feature] : [],
              items: made.item ? [made.item] : [],
              spells: made.spell ? [made.spell] : [],
            },
            path,
          ),
        );
      })();
    },
    onDrop: (e: DragEvent) => {
      clear();
      if (!live || own.current || e.defaultPrevented) return;
      if (!sheetKinds(e.dataTransfer.types).length) return;
      e.preventDefault();
      const payload = readDropPayload(e.dataTransfer);
      if (payload.from === path) return;
      const things = payload.things;
      apply(
        addThingsToSheet(
          sheet,
          {
            features: things?.features,
            items: things?.items,
            spells: things?.spells,
            attacks: payload.attacks,
            tags: payload.tags,
          },
          path,
        ),
      );
      if (payload.attacks?.length) markAttackTaken();
    },
  };
  return { kinds, props };
}
