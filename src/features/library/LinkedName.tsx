import type { ReactNode } from 'react';
import { useWorkspace } from '../workspace/workspaceStore';
import { manageLibrary } from './libraryPicker';

/** The parts of a feature, item or spell link that say where it points. */
export interface LinkTarget {
  file?: string;
  global?: string;
  library?: string;
}

/** Opens what a link points at: its card index or spell list file in a new tab, or the library dialog. */
export function openLinkSource(link: LinkTarget) {
  if (link.file) useWorkspace.getState().openFile(link.file, { newTab: true });
  else manageLibrary();
}

/** What a click on a linked name does, as text for the tooltip. */
export function linkSourceTitle(link: LinkTarget): string {
  if (link.file) return `Open ${link.file}`;
  return link.global ? 'Open the global library' : 'Open the campaign library';
}

/**
 * The name of a linked feature, item or spell: a link to its source (the file it follows, or the library). An unlinked
 * name is not wrapped, so it stays free to hold inline markdown. See docs/ui/Library Links.md
 */
export function LinkedName({
  link,
  className = '',
  children,
}: {
  link: LinkTarget | undefined;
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
        openLinkSource(link);
      }}
    >
      {children}
    </a>
  );
}
