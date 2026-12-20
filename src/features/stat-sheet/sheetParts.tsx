import type { ReactNode } from 'react';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';

/** Building blocks of stat sheet sections, for the core sections and extensions. See docs/ui/Stat Sheet View.md#Sections */

/** Proficiency marker: empty, proficient (filled) or expertise (double ring). Cycles on click in edit mode. */
export function ProficiencyMark({
  level,
  editable,
  expertise = false,
  manual = false,
  label,
  onChange,
}: {
  level: 0 | 1 | 2;
  editable: boolean;
  expertise?: boolean;
  /** A manual value replaces the proficiency bonus; the mark gets a dashed ring. */
  manual?: boolean;
  label: string;
  onChange: (level: 0 | 1 | 2) => void;
}) {
  const text =
    (level === 2 ? 'expertise' : level === 1 ? 'proficient' : 'not proficient') + (manual ? ', manual value' : '');
  const mark = <span className={`prof prof--${level}${manual ? ' prof--manual' : ''}`} aria-hidden="true" />;
  if (!editable)
    return (
      <span className="prof-wrap" title={text}>
        {mark}
        <span className="dice-roller__sr">{text}</span>
      </span>
    );
  const next = ((level + 1) % (expertise ? 3 : 2)) as 0 | 1 | 2;
  return (
    <button
      type="button"
      className="prof-wrap prof-wrap--button"
      aria-label={`${label}: ${text}`}
      title={`${text} (click to change)`}
      onClick={() => onChange(next)}
    >
      {mark}
    </button>
  );
}

/** Right-click menu of a row in view mode: Move up / Move down, and Remove if given (used by features). */
export function openMoveMenu(
  e: { clientX: number; clientY: number; preventDefault: () => void },
  name: string,
  index: number,
  count: number,
  onMove: (from: number, to: number) => void,
  remove?: { label: string; onSelect: () => void },
  /** Entries before Move up (Edit …, Add …). */
  first: MenuEntry[] = [],
) {
  e.preventDefault();
  openMenu(
    { x: e.clientX, y: e.clientY },
    [
      ...(first.length ? [...first, 'separator' as const] : []),
      { label: 'Move up', icon: 'chevron-up', disabled: index <= 0, onSelect: () => onMove(index, index - 1) },
      {
        label: 'Move down',
        icon: 'chevron-down',
        disabled: index >= count - 1,
        onSelect: () => onMove(index, index + 1),
      },
      ...(remove ? (['separator', { ...remove, icon: 'trash', danger: true }] as MenuEntry[]) : []),
    ],
    `${name} options`,
  );
}

export function Card({
  title,
  children,
  drop,
  onAdd,
  accepts,
}: {
  title: string;
  /** The kinds of element this card takes (`data-accepts`): outlined when one is dragged over the sheet's body. */
  accepts?: string;
  children: ReactNode;
  /** Right-click on the card (not on a row) offers this entry, e.g. *Add attack* (view mode). */
  onAdd?: { label: string; onSelect: () => void }[];
  /** Makes the card a drop target (see `useCopyDrop`); it is outlined while something is dragged over it. */
  drop?: {
    over: boolean;
    /** A healing action is dragged over: the outline is green. */ heal?: boolean;
    /** An attack is dragged over: the outline is red (to tell it from healing). */
    attack?: boolean;
    props: Record<string, unknown>;
  };
}) {
  return (
    <section
      className={`card${drop?.over ? ' card--drop' : ''}${drop?.over && drop.heal ? ' card--drop-heal' : ''}${drop?.over && drop.attack ? ' card--drop-attack' : ''}`}
      aria-label={title}
      data-accepts={accepts}
      {...drop?.props}
      onContextMenu={
        onAdd
          ? (e) => {
              if (e.defaultPrevented) return;
              const target = e.target as HTMLElement;
              if (target.closest('input, textarea, [contenteditable=true], .cm-editor')) return;
              e.preventDefault();
              openMenu(
                { x: e.clientX, y: e.clientY },
                onAdd.map((a) => ({ label: a.label, icon: 'plus' as const, onSelect: a.onSelect })),
                `${title} options`,
              );
            }
          : undefined
      }
    >
      <h3 className="card__title">{title}</h3>
      {children}
    </section>
  );
}

export function Stat({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`stat${wide ? ' stat--wide' : ''}`}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{children}</span>
    </div>
  );
}
