import { CARD_KINDS, type Card, type CardKind } from '../../types/cardIndex';
import { plainName } from '../stat-sheet/equipment';

/**
 * Looking at a card index: a search text, a filter by kind and a sort order. Only the view changes, the file keeps its
 * own order. See docs/ui/Card Index View.md#Search, filter and sort
 */
export type CardSort = 'manual' | 'name' | 'name-desc' | 'kind';

export interface CardViewState {
  query: string;
  /** Kinds shown; empty: all kinds. */
  kinds: readonly CardKind[];
  sort: CardSort;
}

export const CARD_SORTS: { value: CardSort; label: string }[] = [
  { value: 'manual', label: 'File order' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'name-desc', label: 'Name Z–A' },
  { value: 'kind', label: 'Kind' },
];

export const noCardView: CardViewState = { query: '', kinds: [], sort: 'manual' };

/** Whether the view hides or reorders anything. */
export const isCardViewActive = (v: CardViewState) => !!v.query.trim() || v.kinds.length > 0 || v.sort !== 'manual';

/** The card's name without markdown. */
export const cardName = (card: Card): string => plainName(card.name ?? '');

/** Text searched for a card: its name and the text of its content. */
export function cardSearchText(card: Card): string {
  const parts: (string | undefined)[] = [card.name];
  switch (card.kind) {
    case 'table':
      parts.push(...card.rows.map((r) => r.text));
      break;
    case 'spell':
      parts.push(card.description, card.school);
      break;
    case 'feature':
      parts.push(card.description, card.source);
      break;
    case 'item':
      parts.push(
        card.notes,
        card.tags?.join(' '),
        card.rarity,
        card.damage,
        card.contents?.map((c) => c.name).join(' '),
      );
      break;
    case 'picture':
      parts.push(card.caption);
      break;
    case 'file':
      parts.push(card.heading, card.file);
      break;
    case 'stat':
      break;
  }
  return parts.filter(Boolean).join(' ');
}

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

/** The cards that match the view, in the order it asks for (the file's own order for `manual`). */
export function visibleCards(cards: readonly Card[], view: CardViewState): Card[] {
  const words = view.query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  let out = cards.filter((c) => {
    if (view.kinds.length && !view.kinds.includes(c.kind)) return false;
    if (!words.length) return true;
    const text = cardSearchText(c).toLocaleLowerCase();
    return words.every((w) => text.includes(w));
  });
  if (view.sort === 'name' || view.sort === 'name-desc') {
    const sign = view.sort === 'name' ? 1 : -1;
    out = [...out].sort((a, b) => sign * collator.compare(cardName(a), cardName(b)));
  } else if (view.sort === 'kind') {
    // Stable: cards of one kind keep the file's order.
    out = [...out].sort((a, b) => CARD_KINDS.indexOf(a.kind) - CARD_KINDS.indexOf(b.kind));
  }
  return out;
}

/** The kinds that occur in `cards`, in `CARD_KINDS` order. */
export const kindsIn = (cards: readonly Card[]): CardKind[] =>
  CARD_KINDS.filter((k) => cards.some((c) => c.kind === k));
