import type { ReactNode } from 'react';
import { useCampaign } from '../campaign/campaignStore';
import { listFiles } from '../text/links';
import { useTableFocus } from '../tables/tableFocus';
import { useWorkspace } from '../workspace/workspaceStore';
import { editLibraryEntry, openLibraryEntry } from './libraryCardStore';
import { manageLibrary, type LibraryKind } from './libraryPicker';
import { libraryEntryOf, libraryHitOf, libraryTargetFor } from './libraryRef';
import { previewAttributes } from '../text/linkPreview';

/** The parts of a feature, item or spell link that say where it points. */
export interface LinkTarget {
  file?: string;
  global?: string;
  library?: string;
  /** The id of the card in `file` (`feature`, `spell` or `item` of the link): it is scrolled to and flashes. */
  feature?: string;
  spell?: string;
  item?: string;
}

/** Whether the file of a link is still in the campaign. */
const fileExists = (file: string) => listFiles(useCampaign.getState().tree).includes(file);

/**
 * Opens what a link points at: its card index, spell list or item file in a new tab, or the library entry as a
 * maximised card. A link to a file that also names a library entry (see `libraryFallback`) falls back to that entry when
 * the file is gone.
 */
export function openLinkSource(link: LinkTarget, kind: LibraryKind) {
  const hit = libraryHitOf(link, kind);
  if (link.file && (fileExists(link.file) || !hit)) {
    const card = link.feature ?? link.spell ?? link.item;
    if (card) useTableFocus.getState().request(link.file, card);
    useWorkspace.getState().openFile(link.file, { newTab: true });
  } else if (hit) {
    if (libraryEntryOf(hit.kind, hit.scope, hit.name)) editLibraryEntry(hit);
    else openLibraryEntry(hit);
  } else manageLibrary();
}

/** What a click on a linked name does, as text for the tooltip. */
export function linkSourceTitle(link: LinkTarget, kind: LibraryKind): string {
  const hit = libraryHitOf(link, kind);
  if (link.file && (fileExists(link.file) || !hit)) return `Open ${link.file}`;
  return link.global ? 'Open it in the global library' : 'Open it in the campaign library';
}

/**
 * The name of a linked feature, item or spell (hover for a preview): a link to its source (the file it follows, or the library). An unlinked
 * name is not wrapped, so it stays free to hold inline markdown. See docs/ui/Library Links.md
 */
export function LinkedName({
  link,
  kind,
  className = '',
  children,
}: {
  link: LinkTarget | undefined;
  kind: LibraryKind;
  className?: string;
  children: ReactNode;
}) {
  if (!link) return <span className={className}>{children}</span>;
  // Hovering the name previews what it points at, like a link in a text: the card of its file, or the library entry.
  const hit = libraryHitOf(link, kind);
  const preview =
    link.file && fileExists(link.file)
      ? previewAttributes({ file: link.file, heading: typeof children === 'string' ? children : '' })
      : hit
        ? previewAttributes({ library: libraryTargetFor(hit.kind, hit.name) })
        : {};
  return (
    <a
      {...preview}
      href="#"
      className={`linked-name ${className}`.trim()}
      title={linkSourceTitle(link, kind)}
      draggable={false}
      onClick={(e) => {
        // Inside a folding summary or a draggable row the click must not fold or start anything.
        e.preventDefault();
        e.stopPropagation();
        openLinkSource(link, kind);
      }}
    >
      {children}
    </a>
  );
}
