import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Icon } from '../../icons/Icon';
import { DieFace } from './DieFace';
import { DIE_SIDES, formatModifier, formatNotation } from './notation';
import { MAX_DICE, MAX_MODIFIER, useRoller } from './rollerStore';
import '../../styles/dice-roller.css';

/**
 * Dice roller popup: rolls on open, shuffles the numbers for a moment, then
 * shows each die, the modifier and the total. See docs/ui/Dice Roller.md
 */
export function DiceRoller() {
  const { open, dice, label, result, faces, shuffling, rollId, close, reroll, stop, setDice } = useRoller();
  const ref = useRef<HTMLDialogElement>(null);
  const rollButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal?.();
      rollButton.current?.focus();
    }
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  const values = shuffling ? faces : (result?.rolls ?? []);
  const total = shuffling ? faces.reduce((sum, v) => sum + v, 0) + dice.modifier : result?.total;

  function onKeyDown(e: KeyboardEvent) {
    // Enter rolls again from anywhere in the popup, except on controls that handle Enter themselves.
    if (e.key !== 'Enter' || e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    if (shuffling) stop();
    else reroll();
  }

  return (
    <dialog
      ref={ref}
      className="dice-roller"
      aria-labelledby="dice-roller-title"
      onClose={close}
      onClick={(e) => e.target === e.currentTarget && close()}
      onKeyDown={onKeyDown}
    >
      <header className="dice-roller__header">
        <div>
          <h2 id="dice-roller-title">{formatNotation(dice)}</h2>
          {label && <p className="dice-roller__label">{label}</p>}
        </div>
        <button type="button" className="icon-button" onClick={close} title="Close">
          <Icon name="close" label="Close dice roller" />
        </button>
      </header>

      <section className="dice-roller__result" aria-busy={shuffling}>
        <ul className="dice-roller__dice" aria-label="Rolled dice">
          {values.map((value, i) => (
            <li key={`${rollId}-${i}`} className={shuffling ? 'die die--shuffling' : 'die die--landed'}>
              <DieFace sides={dice.sides} value={value} />
              <span className="dice-roller__sr">
                d{dice.sides}: {value}
              </span>
            </li>
          ))}
        </ul>
        <p className="dice-roller__sum">
          {dice.modifier !== 0 && (
            <span className="dice-roller__modifier" aria-label={`modifier ${formatModifier(dice.modifier)}`}>
              {formatModifier(dice.modifier)}
            </span>
          )}
          <span className="dice-roller__equals" aria-hidden="true">
            =
          </span>
          <output
            className={shuffling ? 'dice-roller__total dice-roller__total--shuffling' : 'dice-roller__total'}
            aria-live="polite"
            aria-label="Total"
          >
            {/* The shuffling numbers are hidden from screen readers so only the result is announced. */}
            {shuffling ? <span aria-hidden="true">{total}</span> : total}
          </output>
        </p>
      </section>

      <section className="dice-roller__controls" aria-label="Dice">
        <div className="dice-roller__types" role="radiogroup" aria-label="Die type">
          {DIE_SIDES.map((sides) => (
            <button
              key={sides}
              type="button"
              role="radio"
              aria-checked={dice.sides === sides}
              aria-label={`d${sides}`}
              className="dice-roller__type"
              onClick={() => setDice({ sides })}
            >
              <DieFace sides={sides} size={36} />
            </button>
          ))}
        </div>
        <div className="dice-roller__steppers">
          <Stepper
            label="Dice"
            value={String(dice.count)}
            onDown={() => setDice({ count: dice.count - 1 })}
            onUp={() => setDice({ count: dice.count + 1 })}
            downDisabled={dice.count <= 1}
            upDisabled={dice.count >= MAX_DICE}
          />
          <Stepper
            label="Modifier"
            value={formatModifier(dice.modifier)}
            onDown={() => setDice({ modifier: dice.modifier - 1 })}
            onUp={() => setDice({ modifier: dice.modifier + 1 })}
            downDisabled={dice.modifier <= -MAX_MODIFIER}
            upDisabled={dice.modifier >= MAX_MODIFIER}
          />
        </div>
      </section>

      <footer className="dice-roller__footer">
        <span className="dice-roller__hint text-muted">
          <kbd>Enter</kbd> to roll again
        </span>
        <button ref={rollButton} type="button" className="mana-button" onClick={reroll}>
          <Icon name="d20" size={16} />
          Roll again
        </button>
      </footer>
    </dialog>
  );
}

function Stepper({
  label,
  value,
  onDown,
  onUp,
  downDisabled,
  upDisabled,
}: {
  label: string;
  value: string;
  onDown: () => void;
  onUp: () => void;
  downDisabled: boolean;
  upDisabled: boolean;
}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span className="stepper__label">{label}</span>
      <button type="button" className="icon-button icon-button--small" onClick={onDown} disabled={downDisabled}>
        <Icon name="minus" size={16} label={`Decrease ${label.toLowerCase()}`} />
      </button>
      <span className="stepper__value">{value}</span>
      <button type="button" className="icon-button icon-button--small" onClick={onUp} disabled={upDisabled}>
        <Icon name="plus" size={16} label={`Increase ${label.toLowerCase()}`} />
      </button>
    </div>
  );
}
