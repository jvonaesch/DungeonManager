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

/**
 * Small icon next to the name of a participant or member from a stat sheet: a link when it is synced with the
 * sheet, a page when it is a copy that tracks its own values. The text is in the hover title.
 */
export function SheetSourceIcon({ path, synced }: { path: string; synced: boolean }) {
  const text = synced ? `Synced with stat sheet ${path}` : `Copy of stat sheet ${path}`;
  return (
    <span className="combatant__source" title={text}>
      <Icon
        name={synced ? 'link' : 'file'}
        size={14}
        label={synced ? 'Synced with stat sheet' : 'Copy of stat sheet'}
      />
    </span>
  );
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
    <div className="combatant__frame combatant__hp">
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
          <span className="hp__temp" title="Temporary hit points">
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

/**
 * Pencil in the top-right corner of an initiative or party card: switches just this card to edit mode (renaming,
 * linking, AC, max HP, order) while the tab stays in view mode. Pressed while the card is in edit mode.
 */
export function CardEditToggle({ name, editing, onToggle }: { name: string; editing: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="icon-button icon-button--small card-edit-toggle"
      aria-pressed={editing}
      title={editing ? 'Done editing' : 'Edit'}
      onClick={onToggle}
    >
      <Icon name={editing ? 'check' : 'pencil'} size={14} label={editing ? `Done editing ${name}` : `Edit ${name}`} />
    </button>
  );
}
