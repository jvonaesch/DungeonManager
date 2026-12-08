import { useEffect, useRef } from 'react';
import { Icon } from '../../icons/Icon';
import '../../styles/stat-sheet.css';

/**
 * A portrait shown large in a modal dialog; closes with ×, Esc or a click beside it.
 * Used by the Stat Sheet view and the Initiative view. See docs/ui/Stat Sheet View.md#Portrait
 */
export function PortraitLightbox({
  url,
  alt,
  open,
  onClose,
}: {
  url: string;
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

  return (
    <dialog
      ref={ref}
      className="dialog portrait-lightbox"
      aria-label={alt}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <>
          <img src={url} alt={alt} className="portrait-lightbox__image" />
          <button type="button" className="icon-button portrait-lightbox__close" title="Close" onClick={onClose}>
            <Icon name="close" label="Close portrait" />
          </button>
        </>
      )}
    </dialog>
  );
}
