import { describe, expect, it } from 'vitest';
import { packColumns, packSheetsForPrint } from './printPack';

describe('packColumns', () => {
  it('fills the first column, then the next ones, then a new page', () => {
    expect(packColumns([40, 40, 40, 40], 2, 100, 100, 10)).toEqual([
      [
        [0, 1],
        [2, 3],
      ],
    ]);
    expect(packColumns([60, 60, 60], 2, 100, 100, 10)).toEqual([
      [[0], [1]],
      [[2], []],
    ]);
    expect(packColumns([60, 60, 60], 3, 100, 100, 10)).toEqual([[[0], [1], [2]]]);
  });

  it('moves a small card up into a gap that a tall card left', () => {
    // Card 2 doesn't fit on the first page; the small card 3 still does, below card 0.
    expect(packColumns([50, 90, 90, 30], 2, 100, 100, 10)).toEqual([
      [[0, 3], [1]],
      [[2], []],
    ]);
  });

  it('starts the cards on a new page when nothing fits below the header', () => {
    expect(packColumns([60, 20], 2, 30, 100, 10)).toEqual([
      [[], []],
      [[0, 1], []],
    ]);
  });

  it('gives a card taller than a page a column of its own', () => {
    expect(packColumns([250, 40], 2, 100, 100, 10)).toEqual([
      [[], []],
      [[0], [1]],
    ]);
  });
});

describe('packSheetsForPrint', () => {
  it('regroups the cards of a three-column sheet into pages of two columns', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<div class="sheet__body"><div class="sheet__column"><section id="a"></section></div>' +
      '<div class="sheet__column"><section id="b"></section></div>' +
      '<div class="sheet__column"><section id="c"></section></div></div>';
    packSheetsForPrint(root);
    const pages = root.querySelectorAll('.print-page');
    expect(pages).toHaveLength(1);
    expect(pages[0].querySelectorAll('.print-column')).toHaveLength(2);
    expect([...pages[0].querySelectorAll('section')].map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect(root.classList.contains('print-measure')).toBe(false);
  });
});
