import { useMemo } from 'react';
import { useCampaign } from '../campaign/campaignStore';
import { useSettings } from '../settings/settingsStore';
import { useWorkspace, wantsBackgroundTab, wantsNewTab, type TabOpen } from '../workspace/workspaceStore';
import { classifyHref, listFiles, newNotePath, resolvePathTarget, resolveWikiTarget } from './links';
import { useTextUi } from './textUi';
import { focusAnchor } from '../tables/focusAnchor';
import { findLibraryEntry, isLibraryRef, libraryFallback, parseLibraryRef } from '../library/libraryRef';
import { openLibraryCard } from '../library/libraryCardStore';

/**
 * What following a link does, shared by the rendered text and the live editor: opening a file (and scrolling to a
 * heading), scrolling within the text, creating a missing note, opening a web address. See docs/ui/Text View.md#Links
 */
export interface LinkActions {
  path: string;
  files: string[];
  writable: boolean;
  open: (target: string, heading: string, newTab?: TabOpen) => void;
  create: (target: string) => void;
}

/** Whether pressing a link or embed asks for a new tab: Ctrl/Cmd+Shift, or the setting *Always open files in a new tab*. */
export function asksNewTab(e: { ctrlKey: boolean; metaKey?: boolean; shiftKey: boolean }): boolean {
  return wantsNewTab(e) || useSettings.getState().alwaysNewTab;
}

/**
 * Like `asksNewTab`, plus Ctrl/Cmd alone: the file opens in a new tab in the background. Used by every kind of
 * link press (editor, table cells, rendered text, embeds).
 */
export function asksTab(e: { ctrlKey: boolean; metaKey?: boolean; shiftKey: boolean }): TabOpen {
  return wantsBackgroundTab(e) ? 'background' : asksNewTab(e);
}

export function useLinkActions(path: string, writable: boolean): LinkActions {
  const tree = useCampaign((s) => s.tree);
  const files = useMemo(() => listFiles(tree), [tree]);
  return useMemo(
    () => ({
      path,
      files,
      writable,
      open: (target, heading, newTab) => {
        if (!target) {
          // `[[#Card]]` in a data file (an entry of one of its tables): the card is shown and flashes.
          if (/\.json$/i.test(path)) void focusAnchor(path, heading);
          return useTextUi.getState().scrollTo(path, heading);
        }
        useWorkspace.getState().openFile(target, ...(newTab === undefined ? [] : [{ newTab }]));
        if (/\.(md|markdown)$/i.test(target)) useTextUi.getState().scrollTo(target, heading);
        // `[[Tables#Table name]]`, `[[Cards#Card name]]`, `[[Spells#Spell]]`: the card is shown and flashes.
        else if (heading && /\.json$/i.test(target)) void focusAnchor(target, heading);
      },
      create: (target) => {
        const note = newNotePath(target, path);
        if (!note) return;
        const slash = note.lastIndexOf('/');
        void useCampaign
          .getState()
          .createFile(slash < 0 ? '' : note.slice(0, slash), note.slice(slash + 1), 'text')
          .then((created) => created && useWorkspace.getState().openFile(created, { mode: 'edit' }));
      },
    }),
    [path, files, writable],
  );
}

/** A link in the live editor, as its element carries it (`data-link-*`). */
export interface EditorLink {
  kind: 'wiki' | 'markdown';
  /** `[[target]]` name, or the `href` of a `[text](href)` link. */
  target: string;
  heading: string;
}

/** Follows a link of the editor exactly like the rendered text does. */
export function followLink(link: EditorLink, actions: LinkActions, newTab?: TabOpen): void {
  if (link.kind === 'wiki') {
    if (!link.target) return actions.open('', link.heading);
    if (isLibraryRef(link.target)) {
      const ref = parseLibraryRef(link.target);
      const hit = ref && findLibraryEntry(ref);
      if (hit) openLibraryCard(hit);
      return;
    }
    const found = resolveWikiTarget(link.target, actions.files, actions.path);
    if (found) actions.open(found, link.heading, newTab);
    else {
      // No such file: a library entry of that name stands in for it.
      const fallback = libraryFallback(link.target);
      if (fallback) openLibraryCard(fallback);
      else if (actions.writable) actions.create(link.target);
    }
    return;
  }
  const kind = classifyHref(link.target);
  if (kind.kind === 'library') {
    const ref = parseLibraryRef(kind.ref);
    const hit = ref && findLibraryEntry(ref);
    if (hit) openLibraryCard(hit);
    return;
  }
  if (kind.kind === 'anchor') return actions.open('', kind.heading);
  if (kind.kind === 'external') {
    window.open(kind.url, '_blank', 'noopener,noreferrer');
    return;
  }
  if (kind.kind !== 'file') return;
  const found = resolvePathTarget(kind.path, actions.files, actions.path);
  if (found) actions.open(found, kind.heading, newTab);
  else if (actions.writable) actions.create(kind.path);
}

/** The link element (`data-link-kind`) an event target is in, with the link it stands for. */
export function linkOf(target: EventTarget | null): { el: HTMLElement; link: EditorLink } | null {
  const el = target instanceof Element ? target.closest<HTMLElement>('[data-link-kind]') : null;
  if (!el) return null;
  return {
    el,
    link: {
      kind: el.dataset.linkKind === 'wiki' ? 'wiki' : 'markdown',
      target: el.dataset.linkTarget ?? '',
      heading: el.dataset.linkHeading ?? '',
    },
  };
}
