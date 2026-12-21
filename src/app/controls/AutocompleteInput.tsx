import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { matchOptions, type AutocompleteOption } from './autocompleteMatch';

export type { AutocompleteOption };

/** Space between the field and the dropdown, and kept free at the window's edge. */
const GAP = 4;

/**
 * Puts the dropdown below the field (above it when there is more room there), as wide as the field and no taller than
 * the room it has. It is fixed to the window, so the card or fold around the field cannot clip it.
 */
function placeList(list: HTMLElement, field: HTMLElement): void {
  const box = field.getBoundingClientRect();
  const below = window.innerHeight - box.bottom - 2 * GAP;
  const above = box.top - 2 * GAP;
  const up = below < Math.min(list.scrollHeight, 240) && above > below;
  list.style.left = `${box.left}px`;
  list.style.minWidth = `${box.width}px`;
  list.style.maxHeight = `${Math.max(80, up ? above : below)}px`;
  list.style.top = up ? '' : `${box.bottom + GAP}px`;
  list.style.bottom = up ? `${window.innerHeight - box.top + GAP}px` : '';
}

/**
 * A text field with a dropdown of matching suggestions: typing (or ArrowDown) opens it, ArrowUp / ArrowDown cycle
 * through it, Tab or Enter takes the highlighted one (Tab the first when none is), a click takes one, Escape closes it.
 * Enter without an open dropdown calls `onEnter`. See docs/ui/Visual Style.md#Autocomplete
 */
export function AutocompleteInput({
  label,
  value,
  onChange,
  options,
  placeholder,
  className = '',
  onEnter,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly AutocompleteOption[];
  placeholder?: string;
  className?: string;
  onEnter?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const id = useId();
  const matches = open ? matchOptions(options, value) : [];
  const shown = matches.length > 0;
  const fieldRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  /** Where the dropdown is drawn: the modal dialog around the field (drawn above the page), else the page. */
  const [host, setHost] = useState<Element | null>(null);
  const findHost = (field: HTMLElement) => setHost(field.closest('dialog') ?? document.body);

  // While shown, the dropdown follows the field when anything scrolls or the window is resized.
  useLayoutEffect(() => {
    const list = listRef.current;
    const field = fieldRef.current;
    if (!shown || !list || !field) return;
    const place = () => placeList(list, field);
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [shown, matches.length]);

  const take = (option: AutocompleteOption) => {
    onChange(option.value);
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        findHost(e.currentTarget);
        setOpen(true);
        setActive(e.key === 'ArrowDown' ? 0 : -1);
        return;
      }
      if (!shown) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((a) => (a < 0 ? (step > 0 ? 0 : matches.length - 1) : (a + step + matches.length) % matches.length));
    } else if (e.key === 'Tab' && shown && !e.shiftKey) {
      e.preventDefault();
      take(matches[active >= 0 && active < matches.length ? active : 0]);
    } else if (e.key === 'Enter') {
      if (shown && active >= 0 && active < matches.length) {
        e.preventDefault();
        take(matches[active]);
      } else {
        setOpen(false);
        onEnter?.();
      }
    } else if (e.key === 'Escape' && shown) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <span className={`autocomplete ${className}`}>
      <input
        ref={fieldRef}
        className="text-input"
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={`${id}-list`}
        aria-activedescendant={shown && active >= 0 ? `${id}-${active}` : undefined}
        placeholder={placeholder}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          findHost(e.currentTarget);
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={(e) => {
          findHost(e.currentTarget);
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {shown &&
        host &&
        createPortal(
          <ul
            ref={listRef}
            className="autocomplete__list"
            role="listbox"
            id={`${id}-list`}
            aria-label={`${label} suggestions`}
          >
            {matches.map((option, i) => (
              <li
                key={option.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                className={`autocomplete__option${i === active ? ' autocomplete__option--active' : ''}`}
                // Keep the focus in the field (a blur would close the list before the click lands).
                onMouseDown={(e) => {
                  e.preventDefault();
                  take(option);
                }}
                onMouseEnter={() => setActive(i)}
              >
                <span className="autocomplete__value">{option.value}</span>
                {option.label && option.label !== option.value && (
                  <span className="autocomplete__label text-muted">{option.label}</span>
                )}
              </li>
            ))}
          </ul>,
          host,
        )}
    </span>
  );
}
