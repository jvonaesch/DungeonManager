import { describe, expect, it } from 'vitest';
import type { Card } from '../../types/cardIndex';
import { isCardViewActive, kindsIn, noCardView, visibleCards } from './cardFilter';

const cards: Card[] = [
  { kind: 'item', id: 'a', name: 'Rope', notes: 'Hempen', tags: ['gear'] },
  { kind: 'spell', id: 'b', name: 'shield', level: 1, description: 'A barrier of force.' },
  { kind: 'feature', id: 'c', name: '**Darkvision**', description: 'See in the dark.' },
  { kind: 'table', id: 'd', name: 'Loot', rows: [{ id: 'r', text: 'A shiny coin' }] },
  { kind: 'picture', id: 'e', name: 'Map', file: 'maps/map.png', caption: 'The coast' },
];
const ids = (list: Card[]) => list.map((c) => c.id);

describe('visibleCards', () => {
  it('keeps the file order and every card without a view', () => {
    expect(ids(visibleCards(cards, noCardView))).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(isCardViewActive(noCardView)).toBe(false);
  });

  it('searches names and content, all words must match', () => {
    expect(ids(visibleCards(cards, { ...noCardView, query: 'ROPE' }))).toEqual(['a']);
    expect(ids(visibleCards(cards, { ...noCardView, query: 'coin shiny' }))).toEqual(['d']);
    expect(ids(visibleCards(cards, { ...noCardView, query: 'coast' }))).toEqual(['e']);
    expect(ids(visibleCards(cards, { ...noCardView, query: 'gear' }))).toEqual(['a']);
    expect(ids(visibleCards(cards, { ...noCardView, query: 'nothing here' }))).toEqual([]);
  });

  it('filters by kind', () => {
    expect(ids(visibleCards(cards, { ...noCardView, kinds: ['spell', 'item'] }))).toEqual(['a', 'b']);
  });

  it('sorts by name without markdown and case, either way', () => {
    expect(ids(visibleCards(cards, { ...noCardView, sort: 'name' }))).toEqual(['c', 'd', 'e', 'a', 'b']);
    expect(ids(visibleCards(cards, { ...noCardView, sort: 'name-desc' }))).toEqual(['b', 'a', 'e', 'd', 'c']);
  });

  it('sorts by kind keeping the order inside a kind', () => {
    expect(ids(visibleCards(cards, { ...noCardView, sort: 'kind' }))).toEqual(['d', 'b', 'c', 'a', 'e']);
  });

  it('lists the kinds that occur', () => {
    expect(kindsIn(cards)).toEqual(['table', 'spell', 'feature', 'item', 'picture']);
  });
});
