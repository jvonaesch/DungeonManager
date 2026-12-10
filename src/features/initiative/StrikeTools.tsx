import { useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { parseAmount, type StrikeKind } from './strike';

/**
 * Sword, amount field and healing cross next to a participant's AC, on one shared background. Pressing the sword or
 * cross applies the amount to this participant and clears the field; when the field is empty (or not a positive
 * whole number) it is focused instead. Enter deals damage and Shift+Enter heals; after the cross focused the field,
 * Enter heals and Shift+Enter deals damage until the field loses focus. While the field has focus, the button that
 * Enter applies is marked.
 * See docs/ui/Initiative View.md#Damage and heal buttons
 */
const LABELS: Record<StrikeKind, string> = { damage: 'Damage', heal: 'Heal' };

export function StrikeTools({ name, onHit }: { name: string; onHit: (kind: StrikeKind, amount: number) => void }) {
  const [amount, setAmount] = useState('');
  // What Enter does: the cross sets healing when it focuses the empty field; the sword (or leaving the field) resets it.
  const [primary, setPrimary] = useState<StrikeKind>('damage');
  const field = useRef<HTMLInputElement>(null);
  const apply = (kind: StrikeKind) => {
    const value = parseAmount(amount);
    if (value === null) {
      setPrimary(kind);
      return field.current?.focus();
    }
    onHit(kind, value);
    setAmount('');
  };
  const button = (kind: StrikeKind) => (
    <button
      type="button"
      className={`icon-button icon-button--small strike__tool strike__tool--${kind}${primary === kind ? ' strike__tool--primary' : ''}`}
      aria-pressed={primary === kind}
      title={`${LABELS[kind]} ${name} by the amount`}
      onClick={() => apply(kind)}
    >
      <Icon name={kind === 'damage' ? 'sword' : 'heal'} size={14} label={`${LABELS[kind]} ${name}`} />
    </button>
  );

  return (
    <div className="strike" role="group" aria-label={`Damage or heal ${name}`}>
      {button('damage')}
      <input
        ref={field}
        className="text-input strike__input"
        inputMode="numeric"
        aria-label={`Damage or healing amount for ${name}`}
        placeholder="0"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        onBlur={() => setPrimary('damage')}
        onKeyDown={(e) => {
          const other: StrikeKind = primary === 'heal' ? 'damage' : 'heal';
          if (e.key === 'Enter') apply(e.shiftKey ? other : primary);
          else if (e.key === 'Escape') setAmount('');
        }}
      />
      {button('heal')}
    </div>
  );
}
