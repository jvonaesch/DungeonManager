import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDocuments } from '../documents/documentStore';
import { resolveLibraryTarget, useLibraryVersion } from '../library/libraryRef';
import { EmbedPreview } from './EmbedPreview';
import type { EmbedTarget } from './embeds';
import { HOVER_DELAY, LEAVE_DELAY, previewOf, previewPosition, STATIC_DISTANCE } from './linkPreview';

/**
 * Hover previews (mounted once in `App.tsx`): when the pointer rests on a link to a note, a data file or a library
 * entry, a small read-only card of it appears next to the pointer, rendered like an embed (`EmbedPreview`). Links
 * carry the target in `data-preview-*` attributes (`linkPreview.ts`). The pointer can move onto the card and
 * scroll it; the card goes away when the pointer leaves the link and the card, a button is pressed, a key is typed or
 * the page scrolls. *Enlarging* the card (its button opens a popup) keeps it, and the popup, until the popup is closed. See docs/ui/Text View.md#Hover previews
 */
export function HoverPreview() {
  const [shown, setShown] = useState<{ target: EmbedTarget; x: number; y: number } | null>(null);
  useEffect(() => {
    let timer: number | undefined;
    let leaving: number | undefined;
    let anchor = { x: 0, y: 0 };
    /** The link element the shown preview belongs to. */
    let holder: Element | null = null;
    /**
     * The card's enlarge button opened a popup: the card (which owns the popup) stays while it is open, whatever
     * the pointer does; it closes with the first event after the popup is gone.
     */
    let pinned = false;
    /** Whether the popup has been seen open (it mounts a moment after the click). */
    let seen = false;
    let pinnedAt = 0;
    const popupOpen = () => !!document.querySelector('dialog.popup[open]');
    const pinnedNow = () => {
      if (!pinned) return false;
      if (popupOpen()) {
        seen = true;
        return true;
      }
      // Not open yet (just clicked): wait a little before deciding that nothing opened.
      if (!seen && Date.now() - pinnedAt < 1500) return true;
      pinned = false;
      hide();
      return true;
    };
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('.hover-preview .embed__enlarge')) return;
      pinned = true;
      seen = false;
      pinnedAt = Date.now();
      window.clearTimeout(leaving);
      leaving = undefined;
    };
    const inPreview = (t: EventTarget | null) => t instanceof Element && !!t.closest('.hover-preview');
    const hide = () => {
      window.clearTimeout(timer);
      window.clearTimeout(leaving);
      timer = leaving = undefined;
      holder = null;
      setShown(null);
    };
    const onMove = (e: MouseEvent) => {
      if (pinnedNow()) return;
      if (inPreview(e.target)) {
        // The pointer moved onto the card: it stays (and can be scrolled) until the pointer leaves it.
        window.clearTimeout(leaving);
        leaving = undefined;
        return;
      }
      if (e.buttons) return hide();
      const target = e.target instanceof Element ? e.target : null;
      const link = target?.closest('[data-preview-file], [data-preview-library]') ?? null;
      if (holder) {
        // A preview is shown: staying on its link keeps it, anything else closes it after a short grace time
        // that lets the pointer cross the gap to the card.
        if (link === holder) {
          window.clearTimeout(leaving);
          leaving = undefined;
        } else if (leaving === undefined) leaving = window.setTimeout(hide, LEAVE_DELAY);
        return;
      }
      const moved = Math.hypot(e.clientX - anchor.x, e.clientY - anchor.y) > STATIC_DISTANCE;
      if (!moved && timer !== undefined) return;
      if (moved) anchor = { x: e.clientX, y: e.clientY };
      window.clearTimeout(timer);
      const preview = previewOf(target);
      if (!preview) return;
      timer = window.setTimeout(() => {
        void resolve(preview).then((found) => {
          if (!found) return;
          holder = link;
          setShown({ target: found, x: anchor.x, y: anchor.y });
        });
      }, HOVER_DELAY);
    };
    const onDown = (e: Event) => !pinnedNow() && !inPreview(e.target) && hide();
    const onScroll = (e: Event) => !pinnedNow() && !inPreview(e.target) && hide();
    const onKey = () => !pinnedNow() && hide();
    const onLeave = () => !pinnedNow() && hide();
    document.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('scroll', onScroll, true);
    document.addEventListener('wheel', onScroll, { capture: true, passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(leaving);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('wheel', onScroll, true);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);
  return shown ? createPortal(<Card {...shown} />, document.body) : null;
}

/** The embed a link stands for; null when the file has no view (not loadable, or a data file of an unknown shape). */
async function resolve(preview: NonNullable<ReturnType<typeof previewOf>>): Promise<EmbedTarget | null> {
  if ('library' in preview) {
    const library = resolveLibraryTarget(preview.library);
    return library ? { file: preview.library, heading: '', library } : null;
  }
  if (/\.json$/i.test(preview.file)) {
    const store = useDocuments.getState();
    if (!store.docs[preview.file]) await store.load(preview.file);
    const doc = useDocuments.getState().docs[preview.file];
    if (!doc || doc.error || doc.parsed.status !== 'valid') return null;
  }
  return { file: preview.file, heading: preview.heading };
}

function Card({ target, x, y }: { target: EmbedTarget; x: number; y: number }) {
  useLibraryVersion();
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ left: x + 14, top: y + 20 });
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (box)
      setAt(
        previewPosition(
          { x, y },
          { width: box.width, height: box.height },
          { width: window.innerWidth, height: window.innerHeight },
        ),
      );
  }, [x, y, target]);
  return (
    <div ref={ref} className="hover-preview" role="tooltip" style={at}>
      <EmbedPreview target={target} open={() => undefined} />
    </div>
  );
}
