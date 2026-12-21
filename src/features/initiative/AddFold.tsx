import { useState, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';

/**
 * A plus button that unfolds into an "add" card below it (a height and fade transition using `var(--duration)`); the
 * button turns into × to fold it again. Used for *Add participants* in the initiative and *Add members* in parties.
 * The content gets `open` (e.g. to load lists only when shown) and `close` (to fold back after adding).
 * See docs/ui/Initiative View.md#Adding participants
 */
export function AddFold({
  label,
  command,
  children,
}: {
  label: string;
  /** Name for `data-command`, so the palette can open the fold (`add-participants`). */
  command?: string;
  children: (fold: { open: boolean; close: () => void }) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`adder${open ? ' adder--open' : ''}`}>
      <button
        type="button"
        className="secondary-button adder__toggle"
        data-command={command}
        aria-expanded={open}
        aria-label={open ? `Close ${label.toLowerCase()}` : label}
        title={open ? 'Close' : label}
        onClick={() => setOpen(!open)}
      >
        <Icon name={open ? 'close' : 'plus'} size={16} />
        {!open && label}
      </button>
      <div className="adder__fold" aria-hidden={!open} inert={!open}>
        <div className="adder__inner">{children({ open, close: () => setOpen(false) })}</div>
      </div>
    </div>
  );
}
