import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import { useUi } from '../../app/uiStore';
import { MarkdownField } from '../text/MarkdownField';
import { FloatingPanel } from '../../app/floating/FloatingPanel';
import type { Attack, EquipmentItem, Feature, Spell } from '../../types/statSheet';
import { itemStatRows } from '../items/itemFields';
import { SPELL_DETAIL_LABELS, SPELL_LEVEL_NAMES, spellDetailRows } from '../library/spellLibrary';
import { ConcentrationMark } from '../stat-sheet/ConcentrationMark';
import { NumberField, Rollable, RollableNotation, RemoveButton, TagList } from '../stat-sheet/fields';
import { EffectRoundsField } from '../stat-sheet/EffectRoundsField';
import { UseContext, useSpender, type UseApi } from '../uses/useContext';
import { UseButton } from '../uses/UseButton';
import { castingTimeUse, type UseCode } from '../uses/useCode';
import { d20 } from '../dice/dice';
import { startDamageDrag } from './damageDrag';
import { formatModifier } from '../stat-sheet/abilities';
import type { MenuEntry } from '../../app/menu/menuStore';
import { isExpired, roundsLeft, withRoundsLeft, type EffectRounds } from '../stat-sheet/effectRounds';

const NO_ITEMS: readonly EquipmentItem[] = [];

const NO_ATTACKS: readonly Attack[] = [];

export type BarPanel = 'spells' | 'features' | 'items' | 'attacks' | 'resources';
type Panel = BarPanel;

const PANEL_LABELS: Record<BarPanel, { label: string; icon: 'scroll' | 'list' | 'chest' | 'axe' | 'bolt' }> = {
  spells: { label: 'Spell list', icon: 'scroll' },
  features: { label: 'Feature list', icon: 'list' },
  items: { label: 'Item list', icon: 'chest' },
  attacks: { label: 'Attack list', icon: 'axe' },
  resources: { label: 'Actions and resources', icon: 'bolt' },
};

/** The open list of a card's button bar; lifted into the card so its right-click menu can open the lists too. */
export function useBarPanel(): [BarPanel | null, (panel: BarPanel | null) => void] {
  return useState<BarPanel | null>(null);
}

/**
 * The *View* submenu of a card's right-click menu: one entry per list of the button bar that the card has (a tick
 * marks the open one), for readability. See docs/ui/Initiative View.md#Button bar
 */
export function barViewMenu(
  available: Partial<Record<BarPanel, boolean>>,
  panel: BarPanel | null,
  setPanel: (panel: BarPanel | null) => void,
): MenuEntry[] {
  const entries = (Object.keys(PANEL_LABELS) as BarPanel[])
    .filter((key) => available[key])
    .map((key) => ({
      label: PANEL_LABELS[key].label,
      icon: panel === key ? ('check' as const) : PANEL_LABELS[key].icon,
      onSelect: () => setPanel(panel === key ? null : key),
    }));
  return entries.length ? [{ label: 'View', icon: 'list' as const, submenu: entries }] : [];
}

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
  attacks = NO_ATTACKS,
  onItemQuantity,
  panel: controlledPanel,
  onPanel,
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
  /** The attacks of the sheet; the attack list button (axe) shows when there are any. */
  attacks?: readonly Attack[];
  /** Changes the quantity of the item at an index of `items` (arrows, ammunition, potions…); absent: quantities are text. */
  onItemQuantity?: (index: number, quantity: number) => void;
  /** The open list, when the card keeps it (`useBarPanel`); absent: the bar keeps it itself. */
  panel?: BarPanel | null;
  onPanel?: (panel: BarPanel | null) => void;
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
  const [ownPanel, setOwnPanel] = useState<Panel | null>(null);
  const panel = onPanel ? (controlledPanel ?? null) : ownPanel;
  const setPanel = onPanel ?? setOwnPanel;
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
    live ||
    !!concentrationControl ||
    spells.length > 0 ||
    features.length > 0 ||
    items.length > 0 ||
    attacks.length > 0 ||
    !!resources;
  if (!hasButtons && statusEffects.length === 0) return null;

  return (
    <div className="combatant-bar" ref={bar}>
      {hasButtons && (
        <div
          className="combatant-bar__buttons"
          ref={buttons}
          role="toolbar"
          aria-label={`${name} tools`}
          // Any button but the list buttons (which switch the open list) closes the open list, so it never sits over what the button opens.
          onClickCapture={(e) => {
            if (panel && !(e.target as Element).closest('[data-bar-panel]')) setPanel(null);
          }}
        >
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
              data-bar-panel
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
              data-bar-panel
              title="Feature list"
              onClick={() => toggle('features')}
            >
              <Icon name="list" size={16} label={`${name} feature list`} />
            </button>
          )}
          {attacks.length > 0 && (
            <button
              type="button"
              className="icon-button icon-button--small"
              aria-expanded={panel === 'attacks'}
              data-bar-panel
              title="Attack list"
              onClick={() => toggle('attacks')}
            >
              <Icon name="axe" size={16} label={`${name} attack list`} />
            </button>
          )}
          {items.length > 0 && (
            <button
              type="button"
              className="icon-button icon-button--small"
              aria-expanded={panel === 'items'}
              data-bar-panel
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
              data-bar-panel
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
      {panel === 'attacks' && shell(<AttackListPanel name={name} attacks={attacks} />)}
      {panel === 'items' &&
        shell(<ItemListPanel name={name} items={items} onQuantity={live ? onItemQuantity : undefined} />)}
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

/**
 * The heading of a spell level in the spell list. In a list that can spend (the participant is live) a level from 1st
 * has a small *Use slot* button next to its title that uses up one spell slot of that level (any of them); it is dimmed once none is left. Cantrips and
 * lists that cannot spend show a plain heading.
 */
function SlotLevelHeading({ level }: { level: number }) {
  const api = useSpender();
  const [note, setNote] = useState('');
  if (!api || level < 1) return <h5 className="sheet__subhead">{SPELL_LEVEL_NAMES[level]}</h5>;
  const use: UseCode = { kind: 'slot', level, quantity: 1, label: `Level ${level} spell` };
  const spent = api.spent(use);
  const nth = SPELL_LEVEL_NAMES[level];
  const left = api.remaining?.(use);
  return (
    <h5 className="sheet__subhead combatant-bar__level-head">
      <span>{nth}</span>
      <button
        type="button"
        className={`combatant-bar__slot${spent ? ' combatant-bar__slot--spent' : ''}${note ? ' combatant-bar__slot--failed' : ''}`}
        title={note || (spent ? `No ${nth} spell slots left` : `Use up one ${nth} spell slot`)}
        onClick={() => {
          const error = api.spend(use);
          setNote(error ?? '');
          if (error) window.setTimeout(() => setNote(''), 2500);
        }}
      >
        Use slot
      </button>
      {left && (
        <span
          className="combatant-bar__slots-left text-muted num-value"
          title={`${left.left} of ${left.max} ${nth} spell slots left`}
        >
          {left.left}/{left.max} left
        </span>
      )}
    </h5>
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
          <SlotLevelHeading level={level} />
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

/** The attacks of the sheet with their to-hit and damage as dice buttons, like on the stat sheet. */
function AttackListPanel({ name, attacks }: { name: string; attacks: readonly Attack[] }) {
  return (
    <div className="combatant-bar__panel" role="region" aria-label={`${name} attack list`}>
      <ul className="attacks">
        {attacks.map((attack, i) => (
          <li key={i} className="attack">
            <span className="attack__name">{attack.name || 'Unnamed attack'}</span>
            {attack.toHit !== undefined && !attack.healing ? (
              <Rollable
                dice={d20(attack.toHit)}
                label={`${name} · ${attack.name} attack`}
                name={`${attack.name} attack`}
              >
                {formatModifier(attack.toHit)}
              </Rollable>
            ) : (
              // Keeps the damage in its column when there is no attack roll.
              <span aria-hidden />
            )}
            <span className="attack__damage">
              <RollableNotation
                notation={attack.damage}
                label={`${name} · ${attack.name} damage`}
                name={`${attack.name} damage`}
                healing={attack.healing}
                onDragStart={(e) =>
                  startDamageDrag(e, {
                    notation: attack.damage,
                    label: `${name} · ${attack.name} ${attack.healing ? 'healing' : 'damage'}`,
                    healing: attack.healing,
                  })
                }
              />
              {attack.damageType && <span className="attack__damage-type text-muted"> {attack.damageType}</span>}
            </span>
            {attack.notes && <span className="attack__notes text-muted">{attack.notes}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ItemListPanel({
  name,
  items,
  onQuantity,
}: {
  name: string;
  items: readonly EquipmentItem[];
  onQuantity?: (index: number, quantity: number) => void;
}) {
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
                <>
                  <span className="spell__name">{item.name || 'Unnamed item'}</span>
                  {/* Right-aligned; a small field that spends or adds one without opening the row. */}
                  {onQuantity ? (
                    <span className="item-qty" onClick={(e) => e.stopPropagation()}>
                      <NumberField
                        label={`${item.name || 'Item'} quantity`}
                        value={item.quantity ?? 1}
                        min={0}
                        max={9999}
                        editable
                        onChange={(quantity) => onQuantity(i, quantity)}
                      />
                    </span>
                  ) : (
                    (item.quantity ?? 1) !== 1 && <span className="item-qty text-muted">× {item.quantity}</span>
                  )}
                </>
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
              <MarkdownField label={`${item.name} notes`} value={item.notes ?? ''} editable={false} compact />
            </ListRow>
          );
        })}
      </ul>
    </div>
  );
}
