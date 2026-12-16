import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import { useUi } from '../../app/uiStore';
import { MarkdownField } from '../text/MarkdownField';
import { FloatingPanel } from '../../app/floating/FloatingPanel';
import type { EquipmentItem, Feature, Spell } from '../../types/statSheet';
import { itemStatRows } from '../items/itemFields';
import { SPELL_DETAIL_LABELS, SPELL_LEVEL_NAMES, spellDetailRows } from '../library/spellLibrary';
import { ConcentrationMark } from '../stat-sheet/ConcentrationMark';
import { RemoveButton, TagList } from '../stat-sheet/fields';
import { EffectRoundsField } from '../stat-sheet/EffectRoundsField';
import { UseContext, type UseApi } from '../uses/useContext';
import { UseButton } from '../uses/UseButton';
import { castingTimeUse } from '../uses/useCode';
import { isExpired, roundsLeft, withRoundsLeft, type EffectRounds } from '../stat-sheet/effectRounds';

const NO_ITEMS: readonly EquipmentItem[] = [];

type Panel = 'spells' | 'features' | 'items' | 'resources';

/**
 * The button bar of an initiative participant or party member, the same widget in both views: on the left the
 * status effect flask, the spell list, the feature list, the item list and the bolt for the resources (action economy, slots,
 * resources), on the right the remove button. The lists and the resources unfold below the bar, one at a time,
 * followed by the status effect input (while the flask is pressed) and the status effect chips.
 * See docs/ui/Initiative View.md#Button bar
 */
export function CombatantBar({
  name,
  live,
  statusEffects,
  onStatusEffects,
  effectRounds,
  onEffectRounds,
  spells,
  features,
  items = NO_ITEMS,
  concentration,
  onConcentrate,
  concentrationControl,
  onRemove,
  removeLabel,
  resources,
  onUse,
}: {
  name: string;
  live: boolean;
  statusEffects: string[];
  onStatusEffects: (items: string[]) => void;
  /** Rounds left of status effects with a duration; each chip shows (and while live edits) its own. */
  effectRounds?: EffectRounds;
  onEffectRounds?: (rounds: EffectRounds | undefined) => void;
  spells: readonly Spell[];
  features: readonly Feature[];
  /** The equipment of the sheet (links resolved); the item list button shows when there is any. */
  items?: readonly EquipmentItem[];
  concentration: string | null;
  onConcentrate: (spell: string | null) => void;
  /** The concentration icon or *Concentrating on …* line, the rightmost item of the button row (before remove) (initiative only). */
  concentrationControl?: ReactNode;
  onRemove?: () => void;
  removeLabel?: string;
  /** The resource panel, unfolded by the bolt, the rightmost button on the left. */
  resources?: ReactNode;
  /** Pressing a spending code (`bonus action`, `resource: Rage`…) in the lists spends it; absent: bold text only. */
  onUse?: UseApi;
}) {
  const [adding, setAdding] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const toggle = (next: Panel) => setPanel(panel === next ? null : next);
  // An open list or the resources fold back when the user clicks or taps anywhere else (not in a dialog or menu
  // opened from it, e.g. the dice popup), or presses Escape.
  const bar = useRef<HTMLDivElement>(null);
  const buttons = useRef<HTMLDivElement>(null);
  // On desktop the lists float over the app; on phones they unfold inside the card.
  const floating = !useUi((s) => s.phone);
  const shell = (node: ReactNode) => (
    <UseContext.Provider value={onUse ?? null}>
      {floating ? <FloatingPanel anchor={buttons}>{node}</FloatingPanel> : node}
    </UseContext.Provider>
  );
  useEffect(() => {
    if (!panel) return;
    const outside = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target || bar.current?.contains(target) || target.closest('dialog, [role="dialog"], [role="menu"]')) return;
      setPanel(null);
    };
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setPanel(null);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape);
    };
  }, [panel]);
  const hasButtons =
    live || !!concentrationControl || spells.length > 0 || features.length > 0 || items.length > 0 || !!resources;
  if (!hasButtons && statusEffects.length === 0) return null;

  return (
    <div className="combatant-bar" ref={bar}>
      {hasButtons && (
        <div className="combatant-bar__buttons" ref={buttons} role="toolbar" aria-label={`${name} tools`}>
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
              <Icon name="scroll" size={16} label={`${name} spell list`} />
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
              <Icon name="list" size={16} label={`${name} feature list`} />
            </button>
          )}
          {items.length > 0 && (
            <button
              type="button"
              className="icon-button icon-button--small"
              aria-expanded={panel === 'items'}
              title="Item list"
              onClick={() => toggle('items')}
            >
              <Icon name="chest" size={16} label={`${name} item list`} />
            </button>
          )}
          {resources && (
            <button
              type="button"
              className="icon-button icon-button--small"
              aria-expanded={panel === 'resources'}
              title="Actions and resources"
              onClick={() => toggle('resources')}
            >
              <Icon name="bolt" size={16} label={`${panel === 'resources' ? 'Hide' : 'Show'} ${name} resources`} />
            </button>
          )}
          {concentrationControl}
          <span className="combatant-bar__end">
            {onRemove && <RemoveButton label={removeLabel ?? `Remove ${name}`} onClick={onRemove} />}
          </span>
        </div>
      )}
      {panel === 'spells' &&
        shell(
          <SpellListPanel
            name={name}
            spells={spells}
            concentration={concentration}
            live={live}
            onConcentrate={onConcentrate}
          />,
        )}
      {panel === 'features' && shell(<FeatureListPanel name={name} features={features} />)}
      {panel === 'items' && shell(<ItemListPanel name={name} items={items} />)}
      {panel === 'resources' && shell(resources)}
      <TagList
        label={`${name} status effects`}
        items={statusEffects}
        editable={live}
        placeholder="Add a status effect…"
        showInput={adding}
        onInputDone={() => setAdding(false)}
        onChange={onStatusEffects}
        renderExtra={(effect) => (
          <EffectRoundsField
            name={`${name} ${effect}`}
            left={roundsLeft(effectRounds, effect)}
            editable={live && !!onEffectRounds}
            onChange={(left) => onEffectRounds?.(withRoundsLeft(effectRounds, effect, left))}
          />
        )}
        itemClassName={(effect) => (isExpired(effectRounds, effect) ? 'tag--expired' : '')}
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
                          <dd>
                            {label === SPELL_DETAIL_LABELS.castingTime && castingTimeUse(value) ? (
                              <UseButton use={castingTimeUse(value)!} text={value} />
                            ) : (
                              value
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <MarkdownField
                    label={`${spell.name} description`}
                    value={spell.description ?? ''}
                    editable={false}
                    empty="No description"
                    compact
                  />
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
            <MarkdownField
              label={`${feature.name} description`}
              value={feature.description}
              editable={false}
              empty="No description"
              compact
            />
          </ListRow>
        ))}
      </ul>
    </div>
  );
}

function ItemListPanel({ name, items }: { name: string; items: readonly EquipmentItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="combatant-bar__panel" role="region" aria-label={`${name} item list`}>
      <ul className="spells__list">
        {items.map((item, i) => {
          const rows = itemStatRows(item);
          return (
            <ListRow
              key={i}
              open={open === i}
              onToggle={() => setOpen(open === i ? null : i)}
              summary={
                <span className="spell__name">
                  {item.name || 'Unnamed item'}
                  {(item.quantity ?? 1) !== 1 && <span className="text-muted"> × {item.quantity}</span>}
                </span>
              }
            >
              {rows.length > 0 && (
                <dl className="spell__details">
                  {rows.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-muted">{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <MarkdownField
                label={`${item.name} notes`}
                value={item.notes ?? ''}
                editable={false}
                empty="No description"
                compact
              />
            </ListRow>
          );
        })}
      </ul>
    </div>
  );
}
