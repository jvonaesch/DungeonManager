import { useState } from 'react';
import { Icon } from '../../icons/Icon';
import type { StatSheet } from '../../types/statSheet';
import { NumberField } from '../stat-sheet/fields';
import { usePortraitUrl } from '../stat-sheet/portrait';
import { PortraitLightbox } from '../stat-sheet/PortraitLightbox';
import type { LiveValues } from './linkedSheets';
import { applyDamage, applyHealing } from './turnOrder';

/** Parts of an initiative participant row that the party view shares. See docs/ui/Initiative View.md */

/** Portrait of a participant or party member (the sheet's image, enlarges on click), or the initial of the name. */
export function Avatar({ name, sheet }: { name: string; sheet: StatSheet | undefined }) {
  const url = usePortraitUrl(sheet?.portrait);
  const [failed, setFailed] = useState<string | null>(null);
  const [enlarged, setEnlarged] = useState(false);
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  if (!url || failed === url)
    return (
      <div className="portrait combatant__avatar">
        <span className="portrait__initial" aria-hidden="true">
          {initial}
        </span>
      </div>
    );
  // Like on the stat sheet: a portrait image enlarges on click.
  const alt = `Portrait of ${name}`;
  return (
    <>
      <button
        type="button"
        className="portrait portrait--button combatant__avatar"
        title="Enlarge portrait"
        aria-label={`Enlarge portrait of ${name}`}
        onClick={() => setEnlarged(true)}
      >
        <img src={url} alt="" onError={() => setFailed(url)} />
      </button>
      <PortraitLightbox url={url} alt={alt} open={enlarged} onClose={() => setEnlarged(false)} />
    </>
  );
}

/** Current / max HP and temp with a bar, plus (with `adjust`) an amount field with Damage and Heal buttons. */
export function HitPointsBlock({
  name,
  hp,
  live,
  maxEditable,
  adjust = true,
  onChange,
}: {
  name: string;
  hp: LiveValues['hp'];
  live: boolean;
  maxEditable: boolean;
  /** Show the damage / healing field (initiative); the party view edits the numbers only. */
  adjust?: boolean;
  /** `damage` is set when the Damage button dealt it (death saves at 0 HP need the full amount). */
  onChange: (hp: LiveValues['hp'], damage?: number) => void;
}) {
  const [amount, setAmount] = useState('');
  const value = Number(amount);
  const valid = /^\d+$/.test(amount.trim()) && value > 0;
  const apply = (kind: 'damage' | 'heal') => {
    if (!valid) return;
    if (kind === 'damage') onChange(applyDamage(hp, value), value);
    else onChange(applyHealing(hp, value));
    setAmount('');
  };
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
      {live && adjust && (
        <span className="hp-adjust">
          <input
            className="text-input hp-adjust__input"
            inputMode="numeric"
            aria-label={`Damage or healing for ${name}`}
            placeholder="Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') apply(e.shiftKey ? 'heal' : 'damage');
            }}
          />
          <button type="button" className="text-button" disabled={!valid} onClick={() => apply('damage')}>
            <Icon name="minus" size={14} />
            Damage
          </button>
          <button type="button" className="text-button" disabled={!valid} onClick={() => apply('heal')}>
            <Icon name="plus" size={14} />
            Heal
          </button>
        </span>
      )}
    </div>
  );
}
