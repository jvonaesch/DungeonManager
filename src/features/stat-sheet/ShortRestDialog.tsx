import { useEffect, useRef, useState } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import { Icon } from '../../icons/Icon';
import type { StatSheet } from '../../types/statSheet';
import { formatModifier, modifierOf } from './abilities';
import { dice } from '../dice/dice';
import { formatNotation } from '../dice/notation';
import { Rollable } from './fields';
import { countSpend, hitDicePool, spendHitDie, spendHitDice, type HitDiceSpend, type HitDiceSpent } from './hitDice';

/** A character that takes the short rest: a stat sheet (one entry) or a synced party member. */
export interface ShortRestCharacter {
  id: string;
  name: string;
  sheet: StatSheet;
}

const diceLabel = (n: number) => `${n} hit ${n === 1 ? 'die' : 'dice'}`;

interface Work {
  /** The sheet with the dice rolled so far (hit points and used hit dice). */
  spent: HitDiceSpent;
  /** Dice still to roll, by die size: the number field of each row. */
  spend: HitDiceSpend;
}

/** Adds the rolls of `next` to what `before` rolled already. */
const joined = (before: HitDiceSpent, next: HitDiceSpent): HitDiceSpent => ({
  sheet: next.sheet,
  rolls: [...before.rolls, ...next.rolls],
  healed: before.healed + next.healed,
});

/** The hit points of a character as a bar (the same bar as on initiative and party cards). */
function HealthBar({ name, hp }: { name: string; hp: StatSheet['hitPoints'] }) {
  const ratio = hp.max > 0 ? Math.max(0, Math.min(1, hp.current / hp.max)) : 0;
  return (
    <span className="short-rest__health">
      <span className="short-rest__hp">
        <Icon name="heart" size={14} />
        <span>
          {Math.max(hp.current, 0)} / {hp.max}
        </span>
      </span>
      <span
        className="hp-bar"
        role="meter"
        aria-label={`${name} hit points`}
        aria-valuemin={0}
        aria-valuemax={hp.max}
        aria-valuenow={Math.max(hp.current, 0)}
      >
        <span className="hp-bar__fill" style={{ width: `${ratio * 100}%` }} />
      </span>
    </span>
  );
}

/** The hit dice rows of one character: a number field for the dice to spend, a Roll button and how many are used. */
function HitDiceRows({
  name,
  work,
  onRoll,
}: {
  name: string;
  work: Work;
  /** A hit die was rolled in the dice popup: its size and the die's own value. */
  onRoll: (sides: number, value: number) => void;
}) {
  const sheet = work.spent.sheet;
  const con = modifierOf(sheet, 'con');
  const missing = sheet.hitPoints.max - Math.max(sheet.hitPoints.current, 0);
  return (
    <div className="hit-dice-dialog__member">
      <p className="text-muted">
        Each hit die heals its roll {formatModifier(con)} (Constitution). {missing} hit points are missing.
      </p>
      <ul className="hit-dice-dialog__list">
        {hitDicePool(sheet).map((d) => {
          return (
            <li key={d.sides}>
              <span className="hit-dice-dialog__die">
                d{d.sides}
                <span className="text-muted">
                  ({d.total - d.left} of {d.total} used)
                </span>
              </span>
              <Rollable
                dice={dice(1, d.sides, con)}
                label={`${name} · Hit die`}
                name={`d${d.sides} hit die of ${name}`}
                className={`short-rest__roll${d.left <= 0 ? ' short-rest__roll--spent' : ''}`}
                onRolled={(total) => onRoll(d.sides, total - con)}
              >
                {formatNotation(dice(1, d.sides, con))}
              </Rollable>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * The popup of a short rest, one element for a single stat sheet (a list of one) and for a whole party: per character
 * a health bar and one row per die size with a number field for the hit dice to spend, how many of that size are used
 * and a *Roll* button. Each roll heals the roll plus the Constitution modifier, marks the die used, takes one off the
 * number and moves the bar. Taking the rest rolls the dice still chosen and hands back every character's sheet with
 * its rolls. See docs/ui/Stat Sheet View.md#Hit dice
 */
export function ShortRestDialog({
  characters: given,
  onSpend,
  onRest,
  onClose,
}: {
  characters: ShortRestCharacter[];
  /** A hit die was spent: the character's sheet with it applied, to write right away (not only when the rest is taken). */
  onSpend?: (id: string, sheet: StatSheet) => void;
  onRest: (results: { id: string; spent: HitDiceSpent }[]) => void;
  onClose: () => void;
}) {
  // The list stays as it was when the popup opened, even when spending dice changes who could still spend some.
  const [characters] = useState(given);
  const [work, setWork] = useState<Record<string, Work>>(() =>
    Object.fromEntries(characters.map((c) => [c.id, { spent: { sheet: c.sheet, rolls: [], healed: 0 }, spend: {} }])),
  );
  const workOf = (c: ShortRestCharacter): Work =>
    work[c.id] ?? { spent: { sheet: c.sheet, rolls: [], healed: 0 }, spend: {} };
  // The dice popup reports every (re)roll through the closure of the click: read the latest state from a ref.
  const latest = useRef(work);
  useEffect(() => {
    latest.current = work;
  }, [work]);
  const roll = (id: string, sides: number, value: number) => {
    const current = latest.current[id];
    if (!current) return;
    const next = spendHitDie(current.spent.sheet, sides, value);
    if (next.rolls.length === 0) return;
    const after = { spent: joined(current.spent, next), spend: current.spend };
    latest.current = { ...latest.current, [id]: after };
    setWork(latest.current);
    onSpend?.(id, next.sheet);
  };
  const pending = characters.reduce((n, c) => n + countSpend(workOf(c).spend), 0);
  const rolled = characters.reduce((n, c) => n + workOf(c).spent.rolls.length, 0);
  const finish = () =>
    onRest(
      characters.map((c) => {
        const w = workOf(c);
        // Dice that were chosen but not rolled with the button are rolled now.
        const rest = spendHitDice(w.spent.sheet, w.spend);
        return { id: c.id, spent: rest.rolls.length ? joined(w.spent, rest) : w.spent };
      }),
    );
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
            {rolled > 0 ? 'Close' : 'Cancel'}
          </button>
          <button type="button" className="mana-button" onClick={finish}>
            <Icon name="hourglass" size={14} />
            {pending > 0
              ? `Rest and roll ${diceLabel(pending)}`
              : rolled > 0
                ? `Rest (${diceLabel(rolled)} spent)`
                : 'Rest without spending'}
          </button>
        </>
      }
    >
      <div className="hit-dice-dialog">
        {characters.length > 1 && (
          <p className="text-muted">Open a character to spend hit dice for them. Everyone rests either way.</p>
        )}
        {characters.map((c) => {
          const w = workOf(c);
          const count = w.spent.rolls.length + countSpend(w.spend);
          return (
            <details key={c.id} className="hit-dice-dialog__details" open={characters.length === 1}>
              <summary>
                <Icon name="chevron-right" size={12} className="icon spell__chevron" />
                <span>{c.name}</span>
                {count > 0 && <span className="text-muted"> · {diceLabel(count)}</span>}
                <HealthBar name={c.name} hp={w.spent.sheet.hitPoints} />
              </summary>
              <HitDiceRows name={c.name} work={w} onRoll={(sides, value) => roll(c.id, sides, value)} />
            </details>
          );
        })}
      </div>
    </Popup>
  );
}
