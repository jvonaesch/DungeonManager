import { isOneLiner } from '../text/CollapsibleMarkdown';

/**
 * How a card of a stat sheet shows its description in view mode. Every card type (spell, feature, item) defines the
 * one line it shows as its head (spell: name, link mark, roll and concentration buttons; feature: name and source;
 * item: name, quantity and actions); the description goes **below** the head when it is one short line, and
 * otherwise **folds** behind the head (items fold with an expand button, spells and features with the head's chevron).
 * See docs/ui/Stat Sheet View.md#Card layout
 */
export type DescriptionLayout = 'below' | 'fold';

/**
 * `details` are the extra rows a card shows with its description (the casting details of a spell): a card that has
 * them always folds, because they belong to the unfolded part.
 */
export function descriptionLayout(description: string | undefined, details = false): DescriptionLayout {
  return !details && isOneLiner(description ?? '') ? 'below' : 'fold';
}
