import { useState, type ReactNode } from 'react';
import { usePortraitUrl } from './portrait';
import { PortraitLightbox } from './PortraitLightbox';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';

/** The initial shown when a portrait has no image (a picture, e.g. an item's, shows a chest icon instead). */
const portraitInitial = (name: string) => (name.trim()[0] ?? '?').toUpperCase();

/**
 * Every portrait in the app (stat sheet, initiative, party): always a button showing the image or the name's initial.
 * Clicking it enlarges the portrait in a lightbox, unless `onClick` does something else (choosing an image on the
 * stat sheet in edit mode). See docs/ui/Stat Sheet View.md#Portrait
 */
export function PortraitButton({
  name,
  portrait,
  className,
  onClick,
  title,
  label,
  noun = 'portrait',
  icon = 'chest',
  children,
  onPress,
}: {
  name: string;
  /** Image path in the campaign, e.g. `portraits/aria.png`. */
  portrait: string | undefined;
  className?: string;
  onClick?: () => void;
  title?: string;
  label?: string;
  /** What the image is called in labels: a stat sheet's portrait or an item's picture. */
  noun?: 'portrait' | 'picture';
  /** The icon a picture without an image shows (a chest for items). */
  icon?: IconName;
  /** Extra content on top, e.g. the "choose image" overlay. */
  children?: ReactNode;
  /**
   * The click's own action instead of enlarging (e.g. giving an initiative participant the turn); Shift+click still
   * enlarges. Set `label` and `title` to say what it does.
   */
  onPress?: () => void;
}) {
  const url = usePortraitUrl(portrait);
  const [failed, setFailed] = useState<string | null>(null);
  const [enlarged, setEnlarged] = useState(false);
  const shown = url && failed !== url ? url : null;
  const initial = portraitInitial(name);
  const alt = `${noun === 'portrait' ? 'Portrait' : 'Picture'} of ${name || 'unnamed'}`;
  return (
    <>
      <button
        type="button"
        className={`portrait portrait--button${className ? ` ${className}` : ''}`}
        title={title ?? `Enlarge ${noun}`}
        aria-label={label ?? `Enlarge ${noun} of ${name || 'unnamed'}`}
        onClick={(e) => {
          // A mouse click (detail > 0, not Enter or Space) lets go of the focus: holding Shift for Shift+click would
          // otherwise make the browser show the keyboard focus ring, which stays after Shift is released.
          if (onPress && e.detail > 0) e.currentTarget.blur();
          if (onClick) return onClick();
          if (onPress && !e.shiftKey) return onPress();
          setEnlarged(true);
        }}
      >
        {shown ? (
          <img src={shown} alt="" onError={() => setFailed(shown)} />
        ) : noun === 'picture' ? (
          <Icon name={icon} className="portrait__chest" aria-hidden="true" />
        ) : (
          <span className="portrait__initial" aria-hidden="true">
            {initial}
          </span>
        )}
        {children}
      </button>
      {!onClick && (
        <PortraitLightbox
          url={shown}
          initial={initial}
          chest={noun === 'picture'}
          alt={alt}
          open={enlarged}
          onClose={() => setEnlarged(false)}
        />
      )}
    </>
  );
}
