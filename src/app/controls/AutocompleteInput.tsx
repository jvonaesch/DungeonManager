import { useId, useState, type KeyboardEvent } from 'react';

export interface AutocompleteOption {
  value: string;
  /** Shown next to the value and searched too (e.g. a stat sheet's name next to its path). */
  label?: string;
}

/** At most this many suggestions are listed. */
const MAX = 8;

/** The options that contain the typed text in their value or label (case ignored), those starting with it first. */
export function matchOptions(options: readonly AutocompleteOption[], text: string): AutocompleteOption[] {
  const typed = text.trim().toLocaleLowerCase();
  if (!typed) return options.slice(0, MAX);
  const hits = options.filter(
    (o) => o.value.toLocaleLowerCase().includes(typed) || o.label?.toLocaleLowerCase().includes(typed),
  );
  const starts = (o: AutocompleteOption) =>
    o.value.toLocaleLowerCase().startsWith(typed) || !!o.label?.toLocaleLowerCase().startsWith(typed);
  return [...hits.filter(starts), ...hits.filter((o) => !starts(o))]
    .filter((o) => o.value.toLocaleLowerCase() !== typed)
    .slice(0, MAX);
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

  const take = (option: AutocompleteOption) => {
    onChange(option.value);
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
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
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {shown && (
        <ul className="autocomplete__list" role="listbox" id={`${id}-list`} aria-label={`${label} suggestions`}>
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
        </ul>
      )}
    </span>
  );
}
