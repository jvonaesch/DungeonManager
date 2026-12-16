import { useState } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import { Icon } from '../../icons/Icon';
import type { StatSheet } from '../../types/statSheet';
import { formatModifier, modifierOf } from './abilities';
import { NumberField } from './fields';
import { countSpend, hitDicePool, type HitDiceSpend } from './hitDice';

/** One stepper per die size with dice left. */
export function HitDiceSpender({
  sheet,
  spend,
  onChange,
}: {
  sheet: StatSheet;
  spend: HitDiceSpend;
  onChange: (spend: HitDiceSpend) => void;
}) {
  const con = modifierOf(sheet, 'con');
  const missing = sheet.hitPoints.max - Math.max(sheet.hitPoints.current, 0);
  return (
    <div className="hit-dice-dialog__member">
      <p className="text-muted">
        Each hit die heals its roll {formatModifier(con)} (Constitution). {missing} hit points are missing.
      </p>
      <ul className="hit-dice-dialog__list">
        {hitDicePool(sheet)
          .filter((d) => d.left > 0)
          .map((d) => (
            <li key={d.sides}>
              <span>
                d{d.sides}{' '}
                <span className="text-muted">
                  ({d.left} of {d.total} left)
                </span>
              </span>
              <NumberField
                label={`Spend d${d.sides} hit dice${sheet.name ? ` of ${sheet.name}` : ''}`}
                value={spend[d.sides] ?? 0}
                min={0}
                max={d.left}
                editable
                onChange={(count) => onChange({ ...spend, [d.sides]: count })}
              />
            </li>
          ))}
      </ul>
    </div>
  );
}

const diceLabel = (n: number) => `${n} hit ${n === 1 ? 'die' : 'dice'}`;

/**
 * The popup of a short rest: how many hit dice to spend per die size (each heals its roll plus the Constitution
 * modifier). Taking the rest with nothing chosen is a plain short rest. See docs/ui/Stat Sheet View.md#Hit dice
 */
export function HitDiceDialog({
  sheet,
  onRest,
  onClose,
}: {
  sheet: StatSheet;
  onRest: (spend: HitDiceSpend) => void;
  onClose: () => void;
}) {
  const [spend, setSpend] = useState<HitDiceSpend>({});
  const chosen = countSpend(spend);
  return (
    <Popup
      open
      narrow
      title="Short rest"
      titleIcon="hourglass"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="text-button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="mana-button" onClick={() => onRest(spend)}>
            <Icon name="hourglass" size={14} />
            {chosen > 0 ? `Rest and spend ${diceLabel(chosen)}` : 'Rest without spending'}
          </button>
        </>
      }
    >
      <div className="hit-dice-dialog">
        <HitDiceSpender sheet={sheet} spend={spend} onChange={setSpend} />
      </div>
    </Popup>
  );
}

/**
 * The short rest of a party: one expandable sublist per member who can spend hit dice, all in one popup. Members
 * with dice left start open when they are the only one.
 */
export function PartyHitDiceDialog({
  members,
  onRest,
  onClose,
}: {
  members: { id: string; name: string; sheet: StatSheet }[];
  onRest: (spend: Record<string, HitDiceSpend>) => void;
  onClose: () => void;
}) {
  const [spend, setSpend] = useState<Record<string, HitDiceSpend>>({});
  const total = Object.values(spend).reduce((n, s) => n + countSpend(s), 0);
  return (
    <Popup
      open
      narrow
      title="Short rest"
      titleIcon="hourglass"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="text-button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="mana-button" onClick={() => onRest(spend)}>
            <Icon name="hourglass" size={14} />
            {total > 0 ? `Rest and spend ${diceLabel(total)}` : 'Rest without spending'}
          </button>
        </>
      }
    >
      <div className="hit-dice-dialog">
        <p className="text-muted">Open a character to spend hit dice for them. Everyone rests either way.</p>
        {members.map((m) => {
          const count = countSpend(spend[m.id] ?? {});
          return (
            <details key={m.id} className="hit-dice-dialog__details" open={members.length === 1}>
              <summary>
                <Icon name="chevron-right" size={12} className="icon spell__chevron" />
                <span>{m.name}</span>
                {count > 0 && <span className="text-muted"> · {diceLabel(count)}</span>}
              </summary>
              <HitDiceSpender
                sheet={m.sheet}
                spend={spend[m.id] ?? {}}
                onChange={(next) => setSpend((s) => ({ ...s, [m.id]: next }))}
              />
            </details>
          );
        })}
      </div>
    </Popup>
  );
}
