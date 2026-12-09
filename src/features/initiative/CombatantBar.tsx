import { useState, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import type { Feature, Spell } from '../../types/statSheet';
import { SPELL_LEVEL_NAMES, spellDetailRows } from '../library/spellLibrary';
import { ConcentrationMark } from '../stat-sheet/ConcentrationMark';
import { RemoveButton, TagList } from '../stat-sheet/fields';

type Panel = 'spells' | 'features' | 'resources';

/**
 * The button bar of an initiative participant or party member, the same widget in both views: on the left the
 * status effect flask, the spell list and the feature list, on the right the remove button and the expand arrow for
 * the resources (action economy, slots, resources). The lists and the resources unfold below the bar, one at a time,
 * followed by the status effect input (while the flask is pressed) and the status effect chips.
 * See docs/ui/Initiative View.md#Button bar
 */
export function CombatantBar({
  name,
  live,
  statusEffects,
  onStatusEffects,
  effectExtra,
  effectClassName,
  spells,
  features,
  concentration,
  onConcentrate,
  onRemove,
  removeLabel,
  resources,
}: {
  name: string;
  live: boolean;
  statusEffects: string[];
  onStatusEffects: (items: string[]) => void;
  /** Extra content in a status effect chip, e.g. the rounds left in an initiative. */
  effectExtra?: (effect: string) => ReactNode;
  effectClassName?: (effect: string) => string;
  spells: readonly Spell[];
  features: readonly Feature[];
  concentration: string | null;
  onConcentrate: (spell: string | null) => void;
  onRemove?: () => void;
  removeLabel?: string;
  /** The resource panel, unfolded by the expand arrow at the right end. */
  resources?: ReactNode;
}) {
  const [adding, setAdding] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const toggle = (next: Panel) => setPanel(panel === next ? null : next);
  const hasButtons = live || spells.length > 0 || features.length > 0 || !!resources;
  if (!hasButtons && statusEffects.length === 0) return null;

  return (
    <div className="combatant-bar">
      {hasButtons && (
        <div className="combatant-bar__buttons" role="toolbar" aria-label={`${name} tools`}>
          {live && (
            <button
              type="button"
              className="icon-button icon-button--small"
              aria-pressed={adding}
              title="Add a status effect"
              onClick={() => setAdding(!adding)}
            >
              <Icon name="flask" size={16} label={`Add a status effect to ${name}`} />
            </button>
          )}
          {spells.length > 0 && (
            <button
              type="button"
              className="icon-button icon-button--small"
              aria-expanded={panel === 'spells'}
              title="Spell list"
              onClick={() => toggle('spells')}
            >
              <Icon name="list-sparkle" size={16} label={`${name} spell list`} />
            </button>
          )}
          {features.length > 0 && (
            <button
              type="button"
              className="icon-button icon-button--small"
              aria-expanded={panel === 'features'}
              title="Feature list"
              onClick={() => toggle('features')}
            >
              <Icon name="scroll" size={16} label={`${name} feature list`} />
            </button>
          )}
          <span className="combatant-bar__end">
            {onRemove && <RemoveButton label={removeLabel ?? `Remove ${name}`} onClick={onRemove} />}
            {resources && (
              <button
                type="button"
                className={`icon-button icon-button--small combatant__expand${panel === 'resources' ? ' combatant__expand--open' : ''}`}
                aria-expanded={panel === 'resources'}
                title={panel === 'resources' ? 'Hide resources' : 'Show resources'}
                onClick={() => toggle('resources')}
              >
                <Icon
                  name="chevron-right"
                  size={16}
                  label={`${panel === 'resources' ? 'Hide' : 'Show'} ${name} resources`}
                />
              </button>
            )}
          </span>
        </div>
      )}
      {panel === 'spells' && (
        <SpellListPanel
          name={name}
          spells={spells}
          concentration={concentration}
          live={live}
          onConcentrate={onConcentrate}
        />
      )}
      {panel === 'features' && <FeatureListPanel name={name} features={features} />}
      {panel === 'resources' && resources}
      <TagList
        label={`${name} status effects`}
        items={statusEffects}
        editable={live}
        placeholder="Add a status effect…"
        showInput={adding}
        onInputDone={() => setAdding(false)}
        onChange={onStatusEffects}
        renderExtra={effectExtra}
        itemClassName={effectClassName}
      />
    </div>
  );
}

/** A collapsible row of a list panel: name in the summary, details below; one row open at a time. */
function ListRow({
  open,
  onToggle,
  summary,
  children,
  after,
}: {
  open: boolean;
  onToggle: () => void;
  summary: ReactNode;
  children: ReactNode;
  after?: ReactNode;
}) {
  return (
    <li className="spell">
      <details open={open}>
        <summary
          onClick={(e) => {
            // Controlled: opening one row closes the others.
            e.preventDefault();
            onToggle();
          }}
        >
          <Icon name="chevron-right" size={12} className="icon spell__chevron" />
          {summary}
        </summary>
        {children}
      </details>
      {after}
    </li>
  );
}

function SpellListPanel({
  name,
  spells,
  concentration,
  live,
  onConcentrate,
}: {
  name: string;
  spells: readonly Spell[];
  concentration: string | null;
  live: boolean;
  onConcentrate: (spell: string | null) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const levels = [...new Set(spells.map((s) => s.level))].sort((a, b) => a - b);
  return (
    <div className="combatant-bar__panel" role="region" aria-label={`${name} spell list`}>
      {levels.map((level) => (
        <section key={level} className="combatant-bar__level">
          <h5 className="sheet__subhead">{SPELL_LEVEL_NAMES[level]}</h5>
          <ul className="spells__list">
            {spells
              .map((spell, i) => ({ spell, i }))
              .filter(({ spell }) => spell.level === level)
              .map(({ spell, i }) => (
                <ListRow
                  key={i}
                  open={open === i}
                  onToggle={() => setOpen(open === i ? null : i)}
                  summary={<span className="spell__name">{spell.name || 'Unnamed spell'}</span>}
                  after={
                    spell.concentration && (
                      <ConcentrationMark
                        spell={spell.name}
                        active={concentration === spell.name}
                        editable={live}
                        onChange={onConcentrate}
                      />
                    )
                  }
                >
                  {spellDetailRows(spell).length > 0 && (
                    <dl className="spell__details">
                      {spellDetailRows(spell).map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-muted">{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {spell.description ? (
                    <p className="sheet__prose">{spell.description}</p>
                  ) : (
                    <p className="text-muted">No description</p>
                  )}
                </ListRow>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function FeatureListPanel({ name, features }: { name: string; features: readonly Feature[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="combatant-bar__panel" role="region" aria-label={`${name} feature list`}>
      <ul className="spells__list">
        {features.map((feature, i) => (
          <ListRow
            key={i}
            open={open === i}
            onToggle={() => setOpen(open === i ? null : i)}
            summary={
              <span className="spell__name">
                {feature.name || 'Unnamed feature'}
                {feature.source && <span className="text-muted"> · {feature.source}</span>}
              </span>
            }
          >
            {feature.description ? (
              <p className="sheet__prose">{feature.description}</p>
            ) : (
              <p className="text-muted">No description</p>
            )}
          </ListRow>
        ))}
      </ul>
    </div>
  );
}
