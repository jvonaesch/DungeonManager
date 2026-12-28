import { useEffect, type RefObject } from 'react';

/**
 * Where the middle of the first line of a card title is, measured from the top of the title (px), for the font the
 * title really has: the line box is split into the font's ascent and descent plus the half-leading, and the middle of
 * the letters (capitals: half the cap height; mixed case: between the x-height and the cap height) sits above the
 * baseline. Icons and buttons of the head centre on it (`--title-centre`, `tables.css`), so they stay level with the
 * text whatever the font. Null when it cannot be measured (no canvas, e.g. in tests): the CSS falls back to the middle of the line box.
 */
export function titleCentre(title: HTMLElement): number | null {
  const ctx = document.createElement('canvas').getContext?.('2d');
  if (!ctx) return null;
  const style = getComputedStyle(title);
  const size = parseFloat(style.fontSize);
  if (!size) return null;
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
  const cap = ctx.measureText('H');
  const x = ctx.measureText('x');
  const ascent = cap.fontBoundingBoxAscent;
  const descent = cap.fontBoundingBoxDescent;
  if (!(ascent > 0) || !cap.actualBoundingBoxAscent) return null;
  const lineHeight = parseFloat(style.lineHeight) || ascent + descent;
  const baseline = (lineHeight - (ascent + descent)) / 2 + ascent;
  const upper = style.textTransform === 'uppercase';
  const glyphs = upper
    ? cap.actualBoundingBoxAscent / 2
    : (cap.actualBoundingBoxAscent + x.actualBoundingBoxAscent) / 4;
  return baseline - glyphs;
}

/** Sets `--title-centre` on the head of a card from the real font of its title (`.tables__name`); keeps it up to date. */
export function useTitleCentre(head: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = head.current;
    const title = el?.querySelector<HTMLElement>('.tables__name');
    if (!el || !title) return;
    const update = () => {
      const centre = titleCentre(title);
      if (centre === null) el.style.removeProperty('--title-centre');
      else el.style.setProperty('--title-centre', `${centre}px`);
    };
    update();
    // The web fonts may arrive later; the size can change with the window.
    void document.fonts?.ready.then(update);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(title);
    return () => observer?.disconnect();
  });
}
