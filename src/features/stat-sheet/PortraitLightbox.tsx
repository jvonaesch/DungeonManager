import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../icons/Icon';
import '../../styles/stat-sheet.css';

/**
 * A portrait shown large in a modal dialog (the image, or the initial when there is none); closes with ×, Esc or a
 * click beside it. Opened by every portrait button (`PortraitButton.tsx`). See docs/ui/Stat Sheet View.md#Portrait
 *
 * Rendered into `<body>` so the styles of wherever the portrait sits (the phone portrait banner styles every
 * `.portrait` inside `.sheet__top`) can't reach it: they once laid the big initial over the × and broke closing.
 */
export function PortraitLightbox({
  url,
  initial,
  chest = false,
  alt,
  open,
  onClose,
}: {
  url: string | null | undefined;
  initial: string;
  /** Shows a chest icon instead of the initial (an item's picture). */
  chest?: boolean;
  alt: string;
  open: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return createPortal(
    <dialog
      ref={ref}
      className="dialog portrait-lightbox"
      aria-label={alt}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <>
          {url ? (
            <img src={url} alt={alt} className="portrait-lightbox__image" />
          ) : (
            <span className="portrait portrait-lightbox__initial" role="img" aria-label={alt}>
              {chest ? (
                <Icon name="chest" className="portrait__chest" />
              ) : (
                <span className="portrait__initial">{initial}</span>
              )}
            </span>
          )}
          <button type="button" className="icon-button portrait-lightbox__close" title="Close" onClick={onClose}>
            <Icon name="close" label="Close portrait" />
          </button>
        </>
      )}
    </dialog>,
    document.body,
  );
}
