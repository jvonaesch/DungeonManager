import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { useCampaign } from '../campaign/campaignStore';
import { useCommonRolls } from '../dice/commonRolls';
import { campaignItems, reopenItem } from './appCommands';
import { diceItems, looksLikeRoll, notationItem } from './diceItems';
import { fileItems, recentItems } from './fileItems';
import { fuzzyFilter, fuzzyScore } from './fuzzy';
import { libraryItems, sourceItems } from './libraryItems';
import { MODE_PLACEHOLDERS, parseQuery, type PaletteItem } from './modes';
import { isPaletteShortcut, usePalette } from './paletteStore';
import { listCommands, useCommandVersion } from './registry';
import '../../styles/command-palette.css';

/** Opens the palette with Ctrl+P (Cmd+P), also in text fields, instead of the browser's print dialog. Mounted once in App.tsx. */
export function useCommandShortcut(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isPaletteShortcut(e) || e.defaultPrevented) return;
      e.preventDefault();
      const { open, setOpen } = usePalette.getState();
      // Another dialog (settings, library, confirmation) has the focus: leave it alone.
      if (!open && document.querySelector('dialog[open]')) return;
      setOpen(!open);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

/** The command palette: a search field and the matching commands; arrows choose, Enter runs, Escape closes. See docs/ui/Command Palette.md */
export function CommandPalette() {
  const open = usePalette((s) => s.open);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog palette"
      aria-label="Command palette"
      onClose={() => usePalette.getState().setOpen(false)}
      onClick={(e) => e.target === ref.current && usePalette.getState().setOpen(false)}
    >
      {open && <PaletteBody />}
    </dialog>
  );
}

/** The available commands as rows. */
function commandRows(): PaletteItem[] {
  return listCommands().map((c) => ({
    id: `cmd:${c.id}`,
    title: c.title,
    shortcut: c.shortcut,
    icon: c.icon,
    run: c.run,
  }));
}

/** Rows ordered by how well the text matches their title (their folder counts a little), the order kept for ties. */
function rank(text: string, rows: PaletteItem[]): PaletteItem[] {
  return rows
    .map((row, index) => ({
      row,
      index,
      score:
        fuzzyScore(text, row.title) ?? (row.detail ? (fuzzyScore(text, `${row.detail} ${row.title}`) ?? null) : null),
    }))
    .filter((r): r is { row: PaletteItem; index: number; score: number } => r.score !== null)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.row);
}

/** The rows of the synchronous modes. */
function localRows(raw: string): PaletteItem[] {
  const { mode, text } = parseQuery(raw);
  switch (mode) {
    case 'commands':
      return fuzzyFilter(text, [...commandRows(), ...campaignItems()], (r) => r.title);
    case 'files': {
      if (text) return fileItems(text);
      const recent = recentItems();
      const seen = new Set(recent.map((r) => r.id));
      return [...recent, ...fileItems('').filter((r) => !seen.has(r.id))];
    }
    case 'dice':
      return diceItems(text);
    case 'library':
      return libraryItems(text);
    default: {
      if (!text) return [...(reopenItem() ? [reopenItem()!] : []), ...recentItems(), ...commandRows()];
      const roll = looksLikeRoll(text) ? notationItem(text) : null;
      const rows = rank(text, [...fileItems(text), ...commandRows(), ...campaignItems()]);
      return roll ? [roll, ...rows] : rows;
    }
  }
}

/** Results of the sources for the `#` mode, loaded after a short pause in typing. */
function useSourceRows(raw: string): { rows: PaletteItem[]; loading: boolean } {
  const { mode, text } = parseQuery(raw);
  const key = mode === 'library' ? text : null;
  const [found, setFound] = useState<{ key: string; rows: PaletteItem[] } | null>(null);
  useEffect(() => {
    if (key === null || key.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      sourceItems(key, controller.signal).then(
        (rows) => !controller.signal.aborted && setFound({ key, rows }),
        () => !controller.signal.aborted && setFound({ key, rows: [] }),
      );
    }, 300);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [key]);
  if (key === null || key.length < 2) return { rows: [], loading: false };
  return found?.key === key ? { rows: found.rows, loading: false } : { rows: [], loading: true };
}

function PaletteBody() {
  const version = useCommandVersion((s) => s.version);
  const tree = useCampaign((s) => s.tree);
  const rolls = useCommonRolls((s) => s.rolls);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const { mode } = parseQuery(query);
  // `version`, the tree and the rolls make the list render again when they change while the palette is open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const local = useMemo(() => localRows(query), [query, version, tree, rolls]);
  const remote = useSourceRows(query);
  const results = useMemo(() => [...local, ...remote.rows], [local, remote.rows]);
  const current = Math.min(active, results.length - 1);

  useEffect(() => {
    listRef.current?.children[current]?.scrollIntoView?.({ block: 'nearest' });
  }, [current]);

  const run = (row: PaletteItem | undefined) => {
    if (!row) return;
    usePalette.getState().setOpen(false);
    // After the dialog closed, so a command that opens a dialog or prints sees a page without the palette.
    setTimeout(() => {
      const fail = (e: unknown) => console.error(`Palette item ${row.id}:`, e);
      try {
        void Promise.resolve(row.run()).catch(fail);
      } catch (e) {
        fail(e);
      }
    }, 0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!results.length) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((current + step + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(results[current]);
    }
  };

  return (
    <div className="palette__body">
      <input
        className="palette__input"
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls="palette-list"
        aria-activedescendant={results[current] ? `palette-option-${current}` : undefined}
        placeholder={MODE_PLACEHOLDERS[mode]}
        autoFocus
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      <ul id="palette-list" className="palette__list" role="listbox" ref={listRef}>
        {results.map((row, i) => (
          <li
            key={row.id}
            id={`palette-option-${i}`}
            role="option"
            aria-selected={i === current}
            className="palette__item"
            onMouseMove={() => setActive(i)}
            onClick={() => run(row)}
          >
            {row.icon && <Icon name={row.icon} size={16} />}
            <span className="palette__title">
              {row.title}
              {row.detail && <span className="palette__detail"> {row.detail}</span>}
            </span>
            {row.shortcut && <kbd className="palette__shortcut">{row.shortcut}</kbd>}
          </li>
        ))}
        {remote.loading && <li className="palette__empty">Searching the sources…</li>}
        {!results.length && !remote.loading && <li className="palette__empty">No matching result</li>}
      </ul>
      <p className="palette__hint" aria-hidden="true">
        <kbd>&gt;</kbd> commands · <kbd>@</kbd> files · <kbd>#</kbd> library · <kbd>/</kbd> dice
      </p>
    </div>
  );
}
