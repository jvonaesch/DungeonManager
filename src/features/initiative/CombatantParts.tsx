import { Icon } from '../../icons/Icon';
import type { StatSheet } from '../../types/statSheet';
import { NumberField } from '../stat-sheet/fields';
import { PortraitButton } from '../stat-sheet/PortraitButton';
import type { LiveValues } from './linkedSheets';

/** Parts of an initiative participant row that the party view shares. See docs/ui/Initiative View.md */

/** Portrait of a participant or party member: the sheet's image or the initial, enlarges on click. */
export function Avatar({ name, sheet }: { name: string; sheet: StatSheet | undefined }) {
  return <PortraitButton name={name} portrait={sheet?.portrait} className="combatant__avatar" />;
}

/** Current / max HP and temp with a bar. Damage and healing in initiative use the sword and cross (StrikeTools). */
export function HitPointsBlock({
  name,
  hp,
  live,
  maxEditable,
  onChange,
}: {
  name: string;
  hp: LiveValues['hp'];
  live: boolean;
  maxEditable: boolean;
  /** `damage` is set for a hit (death saves at 0 HP need the full amount); typed numbers have none. */
  onChange: (hp: LiveValues['hp'], damage?: number) => void;
}) {
  const ratio = hp.max > 0 ? Math.max(0, Math.min(1, hp.current / hp.max)) : 0;

  return (
    <div className="combatant__hp">
      <span className="hp">
        <Icon name="heart" size={14} label="Hit points" />
        <NumberField
          label={`${name} current hit points`}
          value={hp.current}
          min={-999}
          max={9999}
          editable={live}
          className="hp__current"
          onChange={(current) => onChange({ ...hp, current })}
        />
        <span className="text-muted">/</span>
        <NumberField
          label={`${name} maximum hit points`}
          value={hp.max}
          min={0}
          editable={maxEditable}
          onChange={(max) => onChange({ ...hp, max })}
        />
        {(live || hp.temp > 0) && (
          <span className="hp__temp">
            <span className="text-muted">Temp</span>
            <NumberField
              label={`${name} temporary hit points`}
              value={hp.temp}
              min={0}
              editable={live}
              onChange={(temp) => onChange({ ...hp, temp })}
            />
          </span>
        )}
      </span>
      <span className="hp-bar" aria-hidden="true">
        <span className="hp-bar__fill" style={{ width: `${ratio * 100}%` }} />
      </span>
    </div>
  );
}
