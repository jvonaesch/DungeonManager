import { isLibraryTarget } from '../library/libraryRef';
import { isPicture } from './editorWidgets';
import type { EmbedTarget } from './embeds';

/**
 * Hover previews: a link carries what it points at in `data-preview-*` attributes, so `HoverPreview.tsx` can show a
 * small card next to the pointer without knowing the text the link is in. See docs/ui/Text View.md#Hover previews
 */

/** The attributes of a link to a campaign file (`heading`: heading or table name) or to a library entry. */
export function previewAttributes(
  target: { file?: string | null; heading?: string; library?: string } | null,
): Record<string, string> {
  if (!target) return {};
  if (target.library && isLibraryTarget(target.library)) return { 'data-preview-library': target.library };
  if (!target.file || isPicture(target.file)) return {};
  // Only what renders: notes and data files (the host also checks that a data file is valid).
  if (!/\.(md|markdown|json)$/i.test(target.file)) return {};
  return { 'data-preview-file': target.file, 'data-preview-heading': target.heading ?? '' };
}

/** What a link element stands for, or null when it has no preview. `library` is resolved by the caller. */
export function previewOf(el: Element | null): { file: string; heading: string } | { library: string } | null {
  const holder = el?.closest<HTMLElement>('[data-preview-file], [data-preview-library]');
  if (!holder) return null;
  if (holder.dataset.previewLibrary) return { library: holder.dataset.previewLibrary };
  if (holder.dataset.previewFile)
    return { file: holder.dataset.previewFile, heading: holder.dataset.previewHeading ?? '' };
  return null;
}

/** How far the pointer may wander (px) and still count as static. */
export const STATIC_DISTANCE = 4;
/** How long the pointer has to rest before the preview appears (ms). */
export const HOVER_DELAY = 600;
/** How long the pointer may be off both the link and the card before the card closes (ms). */
export const LEAVE_DELAY = 250;

/** Where the preview goes: right and below the pointer, moved back into the window when it would stick out. */
export function previewPosition(
  pointer: { x: number; y: number },
  size: { width: number; height: number },
  view: { width: number; height: number },
): { left: number; top: number } {
  const gap = 14;
  let left = pointer.x + gap;
  let top = pointer.y + gap + 6;
  if (left + size.width > view.width - 8) left = Math.max(8, pointer.x - gap - size.width);
  if (top + size.height > view.height - 8) top = Math.max(8, pointer.y - gap - size.height);
  return { left, top };
}

export type { EmbedTarget };
