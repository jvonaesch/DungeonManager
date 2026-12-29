import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDocuments } from '../documents/documentStore';
import { resolveLibraryTarget, useLibraryVersion } from '../library/libraryRef';
import { EmbedPreview } from './EmbedPreview';
import type { EmbedTarget } from './embeds';
import { HOVER_DELAY, LEAVE_DELAY, previewOf, previewPosition, STATIC_DISTANCE } from './linkPreview';

/**
 * Hover previews (mounted once in `App.tsx`): when the pointer rests on a link to a note, a data file or a library
 * entry, a small read-only card of it (links inside a card open their own cards on top of it) appears next to the pointer, rendered like an embed (`EmbedPreview`). Links
 * carry the target in `data-preview-*` attributes (`linkPreview.ts`). The pointer can move onto the card and
 * scroll it; the card goes away when the pointer leaves the link and the card, a button is pressed, a key is typed or
 * the page scrolls. Inside an open popup the cards are mounted in that popup (`previewHost()`), so they show above it too. *Enlarging* the card (its button opens a popup) keeps it, and the popup, until the popup is closed. See docs/ui/Text View.md#Hover previews
 */
export function HoverPreview() {
  const [shown, setShown] = useState<{ target: EmbedTarget; x: number; y: number; host: HTMLElement }[]>([]);
  useEffect(() => {
    let timer: number | undefined;
    let leaving: number | undefined;
    let anchor = { x: 0, y: 0 };
    /** The shown cards, outermost first; a card opened from a link inside a card follows it. `holder` is the card's link. */
    let stack: { target: EmbedTarget; x: number; y: number; holder: Element | null; host: HTMLElement }[] = [];
    /** How many cards the pointer's position keeps (the rest closes after the leave delay). */
    let keep = 0;
    const publish = () => setShown(stack.map(({ target, x, y, host }) => ({ target, x, y, host })));
    /**
     * The card's enlarge button opened a popup: the cards (which own the popup) stay while it is open, whatever
     * the pointer does; they close with the first event after the popup is gone.
     */
    let pinned = false;
    /** Whether the popup has been seen open (it mounts a moment after the click). */
    let seen = false;
    let pinnedAt = 0;
    /** How many cards the popup holds up (the enlarged card and its parents): they stay while it is open. */
    let pinnedCount = 0;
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
      pinnedCount = levelOf(e.target as Element) + 1;
      seen = false;
      pinnedAt = Date.now();
      window.clearTimeout(leaving);
      leaving = undefined;
    };
    const inPreview = (t: EventTarget | null) => t instanceof Element && !!t.closest('.hover-preview');
    /** Whether the pointer is on a card right now: then nothing but leaving it (or an enlarge) closes it, not a scroll or a layout change elsewhere. */
    let overCard = false;
    /** The nesting level of the card the element is in (0 = outermost), -1 outside all cards. */
    const levelOf = (t: Element | null) => {
      const card = t?.closest<HTMLElement>('.hover-preview');
      return card ? Number(card.dataset.depth ?? 0) : -1;
    };
    const close = (count: number) => {
      window.clearTimeout(leaving);
      leaving = undefined;
      if (count >= stack.length) return;
      stack = stack.slice(0, count);
      publish();
    };
    const hide = () => {
      window.clearTimeout(timer);
      timer = undefined;
      close(0);
    };
    const onMove = (e: MouseEvent) => {
      overCard = inPreview(e.target);
      // While a card is enlarged the page is inert, but links in the popup (or in cards on top of it) get previews.
      const floor = pinnedNow() ? pinnedCount : 0;
      if (floor && !(e.target instanceof Element && e.target.closest('dialog[open]'))) return;
      if (e.buttons && !inPreview(e.target)) return floor ? close(floor) : hide();
      const target = e.target instanceof Element ? e.target : null;
      const link = target?.closest('[data-preview-file], [data-preview-library]') ?? null;
      const level = levelOf(target);
      // Cards the pointer keeps open: the one it is in and those before it, and those whose link it is on.
      const base = Math.max(level + 1, floor);
      keep = base;
      stack.forEach((card, i) => {
        if (link && card.holder === link) keep = Math.max(keep, i + 1);
      });
      if (keep >= stack.length) {
        window.clearTimeout(leaving);
        leaving = undefined;
      } else if (leaving === undefined) {
        // A short grace time lets the pointer cross the gap between a link and its card.
        leaving = window.setTimeout(() => close(keep), LEAVE_DELAY);
      }
      const holds = stack[base]?.holder === link;
      const moved = Math.hypot(e.clientX - anchor.x, e.clientY - anchor.y) > STATIC_DISTANCE;
      if (!moved && timer !== undefined) return;
      if (moved) anchor = { x: e.clientX, y: e.clientY };
      window.clearTimeout(timer);
      timer = undefined;
      const preview = previewOf(target);
      if (!preview || holds) return;
      timer = window.setTimeout(() => {
        void resolve(preview).then((found) => {
          if (!found) return;
          stack = [
            ...stack.slice(0, base),
            { target: found, x: anchor.x, y: anchor.y, holder: link, host: previewHost() },
          ];
          window.clearTimeout(leaving);
          leaving = undefined;
          publish();
        });
      }, HOVER_DELAY);
    };
    const onDown = (e: Event) => !pinnedNow() && !inPreview(e.target) && hide();
    const onScroll = (e: Event) => !overCard && !pinnedNow() && !inPreview(e.target) && hide();
    const onKey = () => !pinnedNow() && hide();
    const onLeave = () => {
      overCard = false;
      if (!pinnedNow()) hide();
    };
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
  // Each card stays in the host it was opened in (a card must not move when a popup opens: it would lose its state).
  return (
    <>
      {shown.map(({ host, ...card }, depth) =>
        createPortal(<Card key={depth} {...card} depth={depth} />, host, String(depth)),
      )}
    </>
  );
}

/**
 * Where the cards are mounted: the topmost open popup if there is one, else the page. A modal popup (a maximised card)
 * sits in the top layer above the page and makes the rest inert, so cards in the page would be hidden behind it.
 */
function previewHost(): HTMLElement {
  const dialogs = document.querySelectorAll<HTMLElement>('dialog[open]');
  return dialogs[dialogs.length - 1] ?? document.body;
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

function Card({ target, x, y, depth }: { target: EmbedTarget; x: number; y: number; depth: number }) {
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
    <div ref={ref} className="hover-preview" role="tooltip" data-depth={depth} style={at}>
      <EmbedPreview target={target} open={() => undefined} />
    </div>
  );
}
