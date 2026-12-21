import { useEffect, useMemo, useRef, useState } from 'react';
import { fuzzyFilter } from './fuzzy';
import { isPaletteShortcut, usePalette } from './paletteStore';
import { listCommands, useCommandVersion, type Command } from './registry';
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

function PaletteBody() {
  const version = useCommandVersion((s) => s.version);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  // `version` makes the list render again when a command is added or removed while the palette is open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const results = useMemo(() => fuzzyFilter(query, listCommands(), (c) => c.title), [query, version]);
  const current = Math.min(active, results.length - 1);

  useEffect(() => {
    listRef.current?.children[current]?.scrollIntoView?.({ block: 'nearest' });
  }, [current]);

  const run = (command: Command | undefined) => {
    if (!command) return;
    usePalette.getState().setOpen(false);
    // After the dialog closed, so a command that opens a dialog or prints sees a page without the palette.
    setTimeout(() => {
      const fail = (e: unknown) => console.error(`Command ${command.id}:`, e);
      try {
        void Promise.resolve(command.run()).catch(fail);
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
        aria-activedescendant={results[current] ? `palette-${results[current].id}` : undefined}
        placeholder="Type a command…"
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
        {results.map((c, i) => (
          <li
            key={c.id}
            id={`palette-${c.id}`}
            role="option"
            aria-selected={i === current}
            className="palette__item"
            onMouseMove={() => setActive(i)}
            onClick={() => run(c)}
          >
            <span>{c.title}</span>
            {c.shortcut && <kbd className="palette__shortcut">{c.shortcut}</kbd>}
          </li>
        ))}
        {!results.length && <li className="palette__empty">No matching command</li>}
      </ul>
    </div>
  );
}
