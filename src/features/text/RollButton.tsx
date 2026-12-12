import { Icon } from '../../icons/Icon';
import { formatNotation } from '../dice/notation';
import { useRoller } from '../dice/rollerStore';
import type { DiceRoll } from '../dice/dice';

/**
 * `` `dice: 1d20+5 | Stealth` ``: a button that opens the dice roller with that roll, like the roll buttons of the
 * stat sheet. Used by the rendered text and by the live editor's widget. See docs/ui/Text View.md#Dice rolls
 */
export function RollButton({ node }: { node: { dice: DiceRoll; notation: string; label: string } }) {
  const notation = formatNotation(node.dice);
  return (
    <button
      type="button"
      className="text__roll"
      title={`Roll ${notation}`}
      aria-label={`Roll ${node.label || notation}: ${notation}`}
      onClick={() => useRoller.getState().openRoller(node.dice, node.label || undefined)}
    >
      <Icon name="d20" size={14} />
      {node.label ? `${node.label} ` : ''}
      <span className="text__roll-dice">{node.label ? notation : node.notation}</span>
    </button>
  );
}
