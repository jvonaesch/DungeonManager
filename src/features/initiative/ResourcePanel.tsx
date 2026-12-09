import { Icon } from '../../icons/Icon';
import type { Participant } from '../../types/initiative';
import type { StatSheet } from '../../types/statSheet';
import { NumberField } from '../stat-sheet/fields';
import {
  movementLeft,
  movementUsedFor,
  participantResources,
  speedOf,
  TURN_ACTION_LABELS,
  TURN_ACTIONS,
  withTurnUsed,
  type SheetResource,
} from './resources';

/**
 * The narrower panel next to the turn order with the resources of one participant: per-turn actions and
 * movement at the top, then the linked sheet's spell slots and custom resources.
 * See docs/ui/Initiative View.md#Resource panel
 */
export function ResourcePanel({
  participant: p,
  sheet,
  live,
  edit,
  onUpdate,
  onResource,
  onClose,
}: {
  participant: Participant;
  sheet: StatSheet | undefined;
  /** Usage can be marked (writable campaign, edit and view mode). */
  live: boolean;
  /** Edit mode: the speed of participants without a sheet can be changed. */
  edit: boolean;
  onUpdate: (patch: Partial<Participant>) => void;
  /** Sets how much of a spell slot level or custom resource is used. */
  onResource: (key: string, used: number) => void;
  onClose: () => void;
}) {
  const speed = speedOf(p, sheet);
  const left = movementLeft(p, speed);
  const used = p.turnUsed ?? {};
  const resources = participantResources(p, sheet);
  const slots = resources.filter((r) => r.group === 'slot');
  const custom = resources.filter((r) => r.group === 'custom');
  const anyUsed = !!p.turnUsed;

  return (
    <aside className="card resource-panel" id={`resources-${p.id}`} aria-label={`${p.name} resources`}>
      <header className="resource-panel__head">
        <h3 className="card__title resource-panel__title">{p.name}</h3>
        <button type="button" className="icon-button icon-button--small" title="Close" onClick={onClose}>
          <Icon name="close" size={14} label={`Close ${p.name} resources`} />
        </button>
      </header>

      <section className="resource-panel__section" aria-label="This turn">
        <div className="resource-panel__subhead">
          <h4 className="sheet__subhead">This turn</h4>
          {live && anyUsed && (
            <button
              type="button"
              className="text-button"
              title="Make all actions and movement available again"
              onClick={() => onUpdate({ turnUsed: undefined })}
            >
              <Icon name="refresh" size={14} />
              Reset
            </button>
          )}
        </div>
        <div className="turn-actions">
          {TURN_ACTIONS.map((action) => {
            const label = TURN_ACTION_LABELS[action];
            const isUsed = !!used[action];
            const className = `turn-action${isUsed ? ' turn-action--used' : ''}`;
            return live ? (
              <button
                key={action}
                type="button"
                className={className}
                aria-pressed={isUsed}
                aria-label={`${isUsed ? 'Restore' : 'Use'} ${p.name}'s ${label.toLowerCase()}`}
                title={isUsed ? `${label} used this turn` : `${label} available`}
                onClick={() => onUpdate({ turnUsed: withTurnUsed(p, { [action]: !isUsed }) })}
              >
                <span className="turn-action__dot" aria-hidden="true" />
                {label}
              </button>
            ) : (
              <span key={action} className={className}>
                <span className="turn-action__dot" aria-hidden="true" />
                {label}
              </span>
            );
          })}
        </div>
        <div className="turn-movement">
          <span className="text-muted">Movement</span>
          <NumberField
            label={`${p.name} movement left`}
            value={left}
            min={0}
            max={speed}
            editable={live}
            className="turn-movement__left"
            onChange={(value) => onUpdate({ turnUsed: withTurnUsed(p, { movement: movementUsedFor(value, speed) }) })}
          />
          <span className="text-muted">/</span>
          {edit && !sheet ? (
            <NumberField
              label={`${p.name} speed`}
              value={speed}
              min={0}
              max={999}
              editable
              onChange={(next) => onUpdate({ speed: next })}
            />
          ) : (
            <span className="num-value">{speed}</span>
          )}
          <span className="text-muted">ft</span>
        </div>
      </section>

      {slots.length > 0 && (
        <ResourceList title="Spell slots" name={p.name} items={slots} live={live} onResource={onResource} />
      )}
      {custom.length > 0 && (
        <ResourceList title="Resources" name={p.name} items={custom} live={live} onResource={onResource} />
      )}
      {resources.length === 0 && (
        <p className="text-muted resource-panel__empty">
          {sheet
            ? 'The stat sheet has no spell slots or other resources.'
            : 'Spell slots and other resources come from a linked stat sheet.'}
        </p>
      )}
      {sheet && !p.sync && resources.length > 0 && (
        <p className="text-muted resource-panel__note">Each copy tracks its own use; the sheet stays unchanged.</p>
      )}
    </aside>
  );
}

export function ResourceList({
  title,
  name,
  items,
  live,
  onResource,
  hideTitle = false,
}: {
  title: string;
  /** Leave out the visible heading (the section keeps `title` as its label). */
  hideTitle?: boolean;
  name: string;
  items: SheetResource[];
  live: boolean;
  onResource: (key: string, used: number) => void;
}) {
  return (
    <section className="resource-panel__section" aria-label={title}>
      {!hideTitle && <h4 className="sheet__subhead">{title}</h4>}
      <ul className="slots__list">
        {items.map((r) => (
          <li key={r.key} className="slot">
            <span className="slot__level" title={r.perTurn ? 'Comes back at the start of each turn' : undefined}>
              {r.label}
              {r.perTurn && <span className="text-muted"> · turn</span>}
            </span>
            <span
              className="slot__pips"
              role="group"
              aria-label={`${name} ${r.label}${r.group === 'slot' ? ' slots' : ''}: ${r.max - r.used} of ${r.max} left`}
            >
              {Array.from({ length: r.max }, (_, i) => {
                const isUsed = i < r.used;
                return live ? (
                  <button
                    key={i}
                    type="button"
                    className={`pip${isUsed ? ' pip--used' : ''}`}
                    aria-label={`${isUsed ? 'Restore' : 'Use'} a ${r.unit} of ${name}`}
                    aria-pressed={isUsed}
                    onClick={() => onResource(r.key, isUsed ? i : i + 1)}
                  />
                ) : (
                  <span key={i} className={`pip${isUsed ? ' pip--used' : ''}`} />
                );
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
