import { Icon } from '../../icons/Icon';
import { withShortcut } from '../documents/viewShortcuts';
import { useGameSystem } from '../../systems/campaignSystem';
import type { RestKind } from './rest';

/**
 * The rest buttons of a stat sheet or a party, as the campaign's game system names them: *Short rest* and *Long rest*
 * in D&D (Shift+S / Shift+L in the focused tab), *Respite* in Draw Steel. See docs/ui/Stat Sheet View.md#Rests
 */
export function RestButtons({ onRest, label }: { onRest: (kind: RestKind) => void; label?: string }) {
  const { rests } = useGameSystem();
  if (!rests.kinds.length) return null;
  return (
    <span className="rest-buttons" role="group" aria-label={label ?? 'Rests'}>
      {rests.kinds.map((kind) => (
        <button
          key={kind}
          type="button"
          className="secondary-button rest-buttons__button"
          data-shortcut={`${kind}-rest`}
          title={withShortcut(rests.hints[kind], `${kind}-rest`)}
          onClick={() => onRest(kind)}
        >
          <Icon name={kind === 'short' ? 'hourglass' : 'moon'} size={14} />
          {rests.labels[kind]}
        </button>
      ))}
    </span>
  );
}
