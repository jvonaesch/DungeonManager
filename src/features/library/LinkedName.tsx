import type { ReactNode } from 'react';
import { useWorkspace } from '../workspace/workspaceStore';
import { manageLibrary, type LibraryKind } from './libraryPicker';
import { openLibraryCard } from './libraryCardStore';

/** The parts of a feature, item or spell link that say where it points. */
export interface LinkTarget {
  file?: string;
  global?: string;
  library?: string;
}

/**
 * Opens what a link points at: its card index or spell list file in a new tab, or for a library link the entry as a
 * maximised card (the library dialog when the kind of entry is not known).
 */
export function openLinkSource(link: LinkTarget, kind?: LibraryKind) {
  if (link.file) useWorkspace.getState().openFile(link.file, { newTab: true });
  else if (kind && (link.global || link.library))
    openLibraryCard({ kind, name: (link.global ?? link.library)!, scope: link.global ? 'global' : 'campaign' });
  else manageLibrary();
}

/** What a click on a linked name does, as text for the tooltip. */
export function linkSourceTitle(link: LinkTarget): string {
  if (link.file) return `Open ${link.file}`;
  return link.global ? 'Show the entry of the global library' : 'Show the entry of the campaign library';
}

/**
 * The name of a linked feature, item or spell: a link to its source (the file it follows, or the library). An unlinked
 * name is not wrapped, so it stays free to hold inline markdown. See docs/ui/Library Links.md
 */
export function LinkedName({
  link,
  kind,
  className = '',
  children,
}: {
  link: LinkTarget | undefined;
  /** What kind of library entry a library link points at, so a click can show it as a card. */
  kind?: LibraryKind;
  className?: string;
  children: ReactNode;
}) {
  if (!link) return <span className={className}>{children}</span>;
  return (
    <a
      href="#"
      className={`linked-name ${className}`.trim()}
      title={linkSourceTitle(link)}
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
