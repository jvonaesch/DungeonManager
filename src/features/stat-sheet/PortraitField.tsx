import { useRef, useState } from 'react';
import { confirm } from '../../app/dialogs/confirmStore';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';
import { deleteUnusedPortrait, savePortrait } from './portrait';
import { PortraitButton } from './PortraitButton';

/**
 * The portrait of a stat sheet or the picture of an item file: the image button (enlarges it in view mode), and in edit
 * mode choosing, replacing and removing the image. Images are stored in the campaign's `portraits/` folder. On phones
 * the parent header (`.sheet__top`) shows it as a banner (phone.css). See docs/ui/Stat Sheet View.md#Portrait
 */
export function PortraitField({
  path,
  name,
  image,
  editable,
  onChange,
  noun = 'portrait',
  icon,
}: {
  /** The file the image belongs to. */
  path: string;
  name: string;
  /** Campaign-relative image path. */
  image: string | undefined;
  editable: boolean;
  onChange: (image: string | undefined) => void;
  noun?: 'portrait' | 'picture';
  /** Icon of a picture without an image (default: a chest). */
  icon?: IconName;
}) {
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  if (!editable) return <PortraitButton name={name} portrait={image} noun={noun} />;

  const remove = async () => {
    const old = image;
    if (!old) return;
    const deletes = old.startsWith('portraits/');
    if (
      deletes &&
      !(await confirm({
        title: `Remove ${noun}?`,
        message: `The image ${old} is deleted from the campaign folder, unless another file uses it.`,
        confirmLabel: 'Remove',
        danger: true,
      }))
    )
      return;
    onChange(undefined);
    if (deletes) await deleteUnusedPortrait(old, path);
  };

  const Noun = noun === 'portrait' ? 'Portrait' : 'Picture';
  return (
    <div className="portrait-edit">
      <PortraitButton
        name={name}
        portrait={image}
        noun={noun}
        icon={icon}
        title={`Choose a ${noun} image`}
        label={`Choose ${noun}`}
        onClick={() => input.current?.click()}
      >
        <span className="portrait__overlay" aria-hidden="true">
          <Icon name="image" size={20} />
        </span>
      </PortraitButton>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={`${Noun} image`}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const old = image;
          try {
            setError(null);
            const next = await savePortrait(path, file);
            onChange(next);
            // The replaced image is no longer needed.
            if (old && old !== next) await deleteUnusedPortrait(old, path);
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      />
      {image && (
        // An × in the image's corner (on phones in the banner's corner, see Stat Sheet View.md#Portrait).
        <button
          type="button"
          className="icon-button icon-button--small portrait__remove"
          title={`Remove ${noun}`}
          onClick={() => void remove()}
        >
          <Icon name="close" size={14} label={`Remove ${noun}`} />
        </button>
      )}
      {error && (
        <p className="sheet__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
