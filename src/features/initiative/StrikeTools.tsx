import { Icon } from '../../icons/Icon';
import type { Strike, StrikeKind } from './strike';

/**
 * Sword (damage) and healing cross next to a participant's AC. Clicking one shows an amount field right next to the
 * buttons; Enter applies it to this participant. See docs/ui/Initiative View.md#Damage and heal buttons
 */
const TOOLS: Record<StrikeKind, { icon: 'sword' | 'heal'; label: string }> = {
  damage: { icon: 'sword', label: 'Damage' },
  heal: { icon: 'heal', label: 'Heal' },
};

export function StrikeTools({
  name,
  strike,
  onClick,
  onAmount,
  onEnter,
  onClose,
}: {
  name: string;
  /** The open amount field, when it belongs to this participant. */
  strike?: Strike;
  onClick: (kind: StrikeKind) => void;
  onAmount: (amount: string) => void;
  onEnter: () => void;
  onClose: () => void;
}) {
  return (
    <div className="strike">
      {(['damage', 'heal'] as const).map((kind) => (
        <button
          key={kind}
          type="button"
          className={`icon-button icon-button--small strike__tool strike__tool--${kind}${strike?.kind === kind ? ' strike__tool--open' : ''}`}
          title={`${TOOLS[kind].label} ${name}`}
          aria-pressed={strike?.kind === kind}
          onClick={() => onClick(kind)}
        >
          <Icon name={TOOLS[kind].icon} size={14} label={`${TOOLS[kind].label} ${name}`} />
        </button>
      ))}
      {strike && (
        <input
          className={`text-input strike__input strike__input--${strike.kind}`}
          inputMode="numeric"
          autoFocus
          aria-label={`${TOOLS[strike.kind].label} for ${name}`}
          placeholder={TOOLS[strike.kind].label}
          value={strike.amount}
          onChange={(e) => onAmount(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onEnter();
            else if (e.key === 'Escape') onClose();
          }}
        />
      )}
    </div>
  );
}
