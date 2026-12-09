import { Icon } from '../../icons/Icon';
import { withShortcut } from '../documents/viewShortcuts';
import { REST_LABELS, type RestKind } from './rest';

/**
 * *Short rest* and *Long rest* buttons of a stat sheet or a party (Shift+S / Shift+L in the focused tab).
 * See docs/ui/Stat Sheet View.md#Rests
 */
export function RestButtons({ onRest, label }: { onRest: (kind: RestKind) => void; label?: string }) {
  return (
    <span className="rest-buttons" role="group" aria-label={label ?? 'Rests'}>
      {(['short', 'long'] as const).map((kind) => (
        <button
          key={kind}
          type="button"
          className="secondary-button rest-buttons__button"
          data-shortcut={`${kind}-rest`}
          title={withShortcut(
            kind === 'short'
              ? 'Short rest: resources that recharge on a short rest come back'
              : 'Long rest: spell slots, resources and hit points come back',
            `${kind}-rest`,
          )}
          onClick={() => onRest(kind)}
        >
          <Icon name={kind === 'short' ? 'hourglass' : 'moon'} size={14} />
          {REST_LABELS[kind]}
        </button>
      ))}
    </span>
  );
}
