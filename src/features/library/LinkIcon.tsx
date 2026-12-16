import { Icon } from '../../icons/Icon';
import type { LibraryKind } from './libraryPicker';
import type { LinkTarget } from './LinkedName';

/** What a link points at, in words: its file, or the library entry it follows. */
export function linkDescription(link: LinkTarget & { sync?: boolean }, kind: LibraryKind): string {
  const noun =
    kind === 'features'
      ? 'feature'
      : kind === 'spells'
        ? 'spell'
        : kind === 'items'
          ? 'item'
          : kind === 'tables'
            ? 'table'
            : 'entry';
  const target = link.file
    ? `${link.file}${link.feature || link.spell || link.item ? ' (a card of it)' : ''}`
    : link.global
      ? `“${link.global}” in the global library`
      : link.library
        ? `“${link.library}” in the campaign library`
        : `its ${noun} source`;
  return `Linked to ${target}. ${link.sync ? 'It updates from the source.' : 'It keeps its own copy.'}`;
}

/**
 * The chain icon after the name of a linked feature, spell, item or table; hovering it says what it is linked to. With
 * `onOpen` it is a button that opens the source (the library entry).
 */
export function LinkIcon({
  link,
  kind,
  onOpen,
}: {
  link: (LinkTarget & { sync?: boolean }) | undefined;
  kind: LibraryKind;
  onOpen?: () => void;
}) {
  if (!link) return null;
  const text = linkDescription(link, kind);
  if (onOpen)
    return (
      <button
        type="button"
        className="spell__link-icon spell__link-icon--button"
        title={`${text} Click to open it.`}
        draggable={false}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onOpen();
        }}
      >
        <Icon name="link" size={12} label={text} />
      </button>
    );
  return (
    <span className="spell__link-icon" title={text}>
      <Icon name="link" size={12} label={text} />
    </span>
  );
}
