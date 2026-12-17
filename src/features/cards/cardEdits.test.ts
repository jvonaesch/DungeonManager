import { describe, expect, it } from 'vitest';
import { newCardIndex, type CardIndex } from '../../types/cardIndex';
import {
  addCard,
  asSpellList,
  cardsOf,
  dropCard,
  featureCard,
  featureOfCard,
  itemCard,
  itemOfCard,
  sheetItem,
  miniSpells,
  miniTables,
  moveCard,
  newCard,
  readCardDrag,
  readFeatureDrag,
  readItemDrag,
  removeCard,
  spellCard,
  spellFromMini,
  statCard,
  swapCards,
  tableCard,
  tableFromMini,
  updateCard,
} from './cardEdits';

const base: CardIndex = {
  ...newCardIndex('Index'),
  cards: [
    { kind: 'feature', id: 'a', name: 'Darkvision', description: 'See in the dark.' },
    { kind: 'item', id: 'b', name: 'Rope', quantity: 2 },
    { kind: 'spell', id: 'c', name: 'Shield', level: 1 },
    { kind: 'table', id: 'd', name: 'Loot', rows: [{ id: 'r1', text: 'Coin' }] },
  ],
};
const ids = (f: CardIndex) => f.cards.map((c) => c.id);

describe('card list edits', () => {
  it('adds, updates and removes cards without touching the old file', () => {
    const added = addCard(base, newCard(base, 'feature'));
    expect(added.cards).toHaveLength(5);
    expect(base.cards).toHaveLength(4);
    expect(new Set(ids(added)).size).toBe(5);
    expect(updateCard(base, 'b', { name: 'Hemp rope' }).cards[1].name).toBe('Hemp rope');
    expect(ids(removeCard(base, 'b'))).toEqual(['a', 'c', 'd']);
  });

  it('moves, drops and swaps cards', () => {
    expect(ids(moveCard(base, 'a', 2))).toEqual(['b', 'c', 'a', 'd']);
    expect(ids(dropCard(base, 'd', 'a', false))).toEqual(['d', 'a', 'b', 'c']);
    expect(ids(dropCard(base, 'a', 'c', true))).toEqual(['b', 'c', 'a', 'd']);
    expect(ids(swapCards(base, 'a', 'd'))).toEqual(['d', 'b', 'c', 'a']);
    expect(dropCard(base, 'a', 'a', true)).toBe(base);
  });

  it('picks the cards of one kind', () => {
    expect(cardsOf(base, 'spell').map((c) => c.name)).toEqual(['Shield']);
  });
});

describe('cards from other data', () => {
  it('turns features and items into cards and back', () => {
    const feature = featureCard(base, { name: 'Rage', description: 'Angry.', source: 'Barbarian' });
    expect(feature).toMatchObject({ kind: 'feature', name: 'Rage' });
    expect(featureOfCard(feature)).toEqual({ name: 'Rage', description: 'Angry.', source: 'Barbarian' });
    const item = itemCard(base, { name: 'Torch', quantity: 3, notes: 'Burns 1 hour' });
    // Item cards have no quantity: it only exists on stat sheets.
    expect(item).not.toHaveProperty('quantity');
    expect(itemOfCard(item)).toEqual({ name: 'Torch', notes: 'Burns 1 hour' });
    expect(sheetItem(itemOfCard(item))).toEqual({ name: 'Torch', quantity: 1, notes: 'Burns 1 hour' });
    expect(ids(addCard(addCard(base, feature), item))).not.toContain(undefined);
  });

  it('gives a spell card a fresh id and drops prepared and file links', () => {
    const card = spellCard(base, { name: 'Bless', level: 1, prepared: true, link: { file: 'x.json', spell: 's' } });
    expect(card.kind).toBe('spell');
    expect(ids(base)).not.toContain(card.id);
    expect('prepared' in card).toBe(false);
    expect(card.link).toBeUndefined();
    expect(spellCard(base, { name: 'Bless', level: 1, link: { library: 'Bless', sync: true } }).link).toEqual({
      library: 'Bless',
      sync: true,
    });
  });

  it('copies a table with fresh row ids', () => {
    const copy = tableCard(base, { id: 't', name: 'Loot', rows: [{ id: 'r1', text: 'Coin' }] });
    expect(copy.kind).toBe('table');
    expect(copy.id).not.toBe('t');
    expect(copy.rows[0].id).not.toBe('r1');
  });

  it('makes a stat card that names its sheet', () => {
    expect(statCard(base, 'creatures/goblin.json', { name: ' Goblin ' })).toMatchObject({
      kind: 'stat',
      file: 'creatures/goblin.json',
      name: 'Goblin',
    });
  });
});

describe('mini files', () => {
  it('wraps a table card for the tables view and takes the edit back', () => {
    const card = base.cards[3] as Extract<CardIndex['cards'][number], { kind: 'table' }>;
    const mini = miniTables(card);
    expect(mini.tables).toHaveLength(1);
    const edited = tableFromMini({ ...mini, tables: [{ ...mini.tables[0], name: 'Treasure' }] }, card);
    expect(edited).toMatchObject({ kind: 'table', id: 'd', name: 'Treasure' });
    // The table left the file (moved into another one): the card goes away.
    expect(tableFromMini({ ...mini, tables: [] }, card)).toBeNull();
  });

  it('wraps a spell card for the spell list view', () => {
    const card = base.cards[2] as Extract<CardIndex['cards'][number], { kind: 'spell' }>;
    const mini = miniSpells(card);
    expect(spellFromMini({ ...mini, spells: [{ ...mini.spells[0], level: 2 }] }, card)).toMatchObject({
      kind: 'spell',
      id: 'c',
      level: 2,
    });
    expect(spellFromMini({ ...mini, spells: [] }, card)).toBeNull();
  });

  it('shows the spell cards as a spell list so spell links can point at a card index', () => {
    expect(asSpellList(base).spells.map((s) => s.id)).toEqual(['c']);
  });
});

describe('drag data', () => {
  it('reads cards, features and items, and refuses anything else', () => {
    expect(readCardDrag(JSON.stringify({ file: 'x.json', card: base.cards[0] }))?.card.id).toBe('a');
    expect(readCardDrag('nope')).toBeNull();
    expect(readCardDrag(JSON.stringify({ file: 'x.json', card: { name: 'no id' } }))).toBeNull();
    expect(readFeatureDrag(JSON.stringify({ file: 's.json', feature: { name: 'Rage' } }))?.feature).toEqual({
      name: 'Rage',
      description: '',
    });
    expect(readFeatureDrag(JSON.stringify({ file: 's.json' }))).toBeNull();
    expect(readItemDrag(JSON.stringify({ file: 's.json', item: { name: 'Rope' } }))?.item.name).toBe('Rope');
    expect(readItemDrag('{}')).toBeNull();
  });
});

describe('same name cards', () => {
  it('a linked card replaces an own card of the same name', () => {
    const file = addCard(newCardIndex('T'), { kind: 'feature', id: 'a', name: 'Rage', description: 'x' });
    const next = addCard(file, {
      kind: 'feature',
      id: 'b',
      name: 'rage',
      description: '',
      link: { library: 'Rage', sync: true },
    });
    expect(next.cards).toHaveLength(1);
    expect(next.cards[0]).toMatchObject({ id: 'a', link: { library: 'Rage' } });
  });
  it('an unlinked card is added', () => {
    const file = addCard(newCardIndex('T'), { kind: 'feature', id: 'a', name: 'Rage', description: 'x' });
    expect(addCard(file, { kind: 'feature', id: 'b', name: 'Rage', description: '' }).cards).toHaveLength(2);
  });
});
