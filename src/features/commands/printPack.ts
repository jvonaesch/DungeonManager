/**
 * Packing the cards of a printed stat sheet onto pages: each page has as many columns as the sheet's layout, at most
 * two, each card goes into the first column (on any page so far) that still has room for it whole, so small cards move up into gaps that a tall card
 * left. A card taller than a page gets a column of its own and is split. See docs/ui/Command Palette.md#Printing
 */

/** The page box the packing plans for: the smaller of A4 and Letter inside the 12 mm margins of `print.css`. */
const MM = 96 / 25.4;
export const PRINT_WIDTH = 186 * MM;
/** A little under Letter's 255 mm, so rounding and borders never push a card over the edge. */
export const PRINT_HEIGHT = 250 * MM;
export const PRINT_GAP = 14;

/** A page as its columns, each the indexes of its cards in order. */
export type PackedPage = number[][];

/** The most columns a printed sheet gets: two fit the width of an A4 or Letter page. */
export const MAX_PRINT_COLUMNS = 2;

/**
 * Places cards of the given heights in pages of `columns` columns. The first page has `firstRoom` left below what
 * comes before the cards (the sheet's header), the others `pageRoom`; cards are `gap` apart.
 */
export function packColumns(
  heights: number[],
  columns: number,
  firstRoom: number,
  pageRoom: number,
  gap: number,
): PackedPage[] {
  const empty = () => Array.from({ length: columns }, (): number[] => []);
  const pages: PackedPage[] = [];
  const used: number[][] = [];
  const room = (page: number) => (page === 0 ? firstRoom : pageRoom);
  heights.forEach((height, card) => {
    for (let page = 0; page < pages.length; page++)
      for (let side = 0; side < columns; side++) {
        const next = used[page][side] + (pages[page][side].length ? gap : 0) + height;
        if (next <= room(page)) {
          pages[page][side].push(card);
          used[page][side] = next;
          return;
        }
      }
    // No room anywhere: a new page. On the first page, when nothing fits below the header, the cards start a page.
    const page = pages.length;
    const add = () => {
      const fresh = empty();
      fresh[0].push(card);
      pages.push(fresh);
      used.push(fresh.map((_, i) => (i === 0 ? height : 0)));
    };
    add();
    if (page === 0 && height > firstRoom) {
      pages[0] = empty();
      used[0] = pages[0].map(() => Infinity);
      add();
    }
  });
  return pages;
}

/**
 * Lays out the cards of each stat sheet in the print copy as `packColumns` plans: measured off-screen at the printed
 * width and column width, then regrouped into `.print-page` blocks of `.print-column`s, each page after the first on a new sheet
 * of paper.
 */
export function packSheetsForPrint(root: HTMLElement): void {
  const bodies = root.querySelectorAll<HTMLElement>('.sheet__body');
  if (!bodies.length) return;
  root.classList.add('print-measure');
  root.style.width = `${PRINT_WIDTH}px`;
  const plans = [...bodies].map((body) => {
    const columns = Math.min(MAX_PRINT_COLUMNS, Math.max(1, body.querySelectorAll(':scope > .sheet__column').length));
    body.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    const cards = [...body.querySelectorAll<HTMLElement>(':scope > .sheet__column > *')];
    const top = body.getBoundingClientRect().top - root.getBoundingClientRect().top;
    // What is left of the first page below the header (the header may itself run over several pages).
    const firstRoom = PRINT_HEIGHT - (top % PRINT_HEIGHT);
    const heights = cards.map((card) => card.getBoundingClientRect().height);
    body.style.gridTemplateColumns = '';
    return { body, cards, pages: packColumns(heights, columns, firstRoom, PRINT_HEIGHT, PRINT_GAP) };
  });
  root.classList.remove('print-measure');
  root.style.width = '';
  for (const { body, cards, pages } of plans) {
    body.replaceChildren(
      ...pages.map((columns, i) => {
        const page = document.createElement('div');
        page.className = 'print-page';
        if (i > 0) page.dataset.newPage = '';
        if (columns.every((column) => !column.length)) page.dataset.empty = '';
        page.append(
          ...columns.map((indexes) => {
            const column = document.createElement('div');
            column.className = 'print-column';
            column.append(...indexes.map((index) => cards[index]));
            return column;
          }),
        );
        return page;
      }),
    );
  }
}
