import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDocuments } from '../documents/documentStore';
import { resolveLibraryTarget, useLibraryVersion } from '../library/libraryRef';
import { EmbedPreview } from './EmbedPreview';
import type { EmbedTarget } from './embeds';
import { HOVER_DELAY, previewOf, previewPosition, STATIC_DISTANCE } from './hoverPreview';

/**
 * Hover previews (mounted once in `App.tsx`): when the pointer rests on a link to a note, a data file or a library
 * entry, a small read-only card of it appears next to the pointer, rendered like an embed (`EmbedPreview`). Links
 * carry the target in `data-preview-*` attributes (`hoverPreview.ts`). The card never takes the pointer, and goes
 * away when the pointer moves, a button is pressed, a key is typed or something scrolls. See docs/ui/Text View.md#Hover previews
 */
export function HoverPreview() {
  const [shown, setShown] = useState<{ target: EmbedTarget; x: number; y: number } | null>(null);
  useEffect(() => {
    let timer: number | undefined;
    let anchor = { x: 0, y: 0 };
    const hide = () => {
      window.clearTimeout(timer);
      timer = undefined;
      setShown(null);
    };
    const onMove = (e: MouseEvent) => {
      if (e.buttons) return hide();
      const moved = Math.hypot(e.clientX - anchor.x, e.clientY - anchor.y) > STATIC_DISTANCE;
      if (!moved && timer !== undefined) return;
      if (moved) {
        anchor = { x: e.clientX, y: e.clientY };
        setShown((s) => (s ? null : s));
      }
      window.clearTimeout(timer);
      const preview = previewOf(e.target instanceof Element ? e.target : null);
      if (!preview) return;
      timer = window.setTimeout(() => {
        void resolve(preview).then((target) => target && setShown({ target, x: anchor.x, y: anchor.y }));
      }, HOVER_DELAY);
    };
    document.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mousedown', hide, true);
    document.addEventListener('keydown', hide, true);
    document.addEventListener('scroll', hide, true);
    document.addEventListener('mouseleave', hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mousedown', hide, true);
      document.removeEventListener('keydown', hide, true);
      document.removeEventListener('scroll', hide, true);
      document.removeEventListener('mouseleave', hide);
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
