import { Fragment, Suspense, lazy, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useGameSystem } from '../../systems/campaignSystem';
import { Icon } from '../../icons/Icon';
import { useSettings } from '../settings/settingsStore';
import { CommonRollsPanel } from './CommonRollsPanel';
import {
  effectiveKeep,
  hasNatural1,
  hasNatural20,
  isNatural1,
  isNatural20,
  isSingleD20Roll,
  isStandardDie,
  isValidSides,
  keptDice,
  sumKept,
  type DiceGroup,
} from './dice';
import { DieFace } from './DieFace';
import { DIE_SIDES, formatModifier, formatNotation, MAX_SIDES, MIN_SIDES } from './notation';
import { rollHeading } from './rollHeading';
import { NumberField } from '../stat-sheet/fields';
import { MAX_DICE, MAX_GROUPS, MAX_MODIFIER, useRoller } from './rollerStore';
import '../../styles/dice-roller.css';

// CodeMirror is loaded when the popup first shows the text input, not with the app.
const DiceInput = lazy(() => import('./DiceInput'));

/**
 * Dice roller popup: rolls on open, shuffles the numbers for a moment, then
 * shows each die, the modifier and the total. See docs/ui/Dice Roller.md
 */
export function DiceRoller() {
  const state = useRoller();
  const { open, dice, active, label, title, extra, result, faces, shuffling, rollId, history, resultTarget, simple } =
    state;
  const rollNotation = useRoller((st) => st.rollNotation);
  const { close, reroll, stop, setGroup, setModifier } = state;
  const keepRolling = useSettings((s) => s.keepRolling);
  const showHistory = useSettings((s) => s.rollHistory);
  const ref = useRef<HTMLDialogElement>(null);
  const rollButton = useRef<HTMLButtonElement>(null);
  const textBox = useRef<HTMLDivElement>(null);
  const resultBox = useRef<HTMLElement>(null);
  // null: open automatically when the active group keeps only some dice or uses a custom die size. Once toggled, the choice
  // sticks until reload, so someone who types rolls keeps the Roll field in reach.
  const [advancedOpen, setAdvancedOpen] = useState<boolean | null>(null);
  // The size the custom die button switches to; follows the last custom size used.
  const [customSides, setCustomSides] = useState(3);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal?.();
      rollButton.current?.focus();
    }
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  useSmoothHeight(textBox, [open, simple]);
  useSmoothHeight(resultBox, [open, simple]);

  const group: DiceGroup = dice.groups[active] ?? dice.groups[0];
  const keep = effectiveKeep(group);
  const customDie = !isStandardDie(group.sides);
  const singleD20 = isSingleD20Roll(dice);
  const natural20 = !shuffling && !!result && hasNatural20(result);
  // A natural 1 only shows when the roll has no natural 20 as well (e.g. several d20s).
  const natural1 = !shuffling && !!result && !natural20 && hasNatural1(result);
  const system = useGameSystem();
  const [typeError, setTypeError] = useState<string | null>(null);
  // What is typed in the field right now, when it was not rolled yet (null: the field shows the current roll).
  const typed = useRef<string | null>(null);
  const commitField = useRef<(() => void) | null>(null);
  const outcome = !shuffling && result ? (system.rollOutcome?.(result) ?? null) : null;

  // Remember the last custom size (state adjusted during render, see react.dev "You might not need an effect").
  if (customDie && customSides !== group.sides) setCustomSides(group.sides);
  const showAdvanced = advancedOpen ?? (!!keep || customDie);
  const waitingForStop = shuffling && keepRolling;
  const notation = formatNotation(dice);
  useEffect(() => {
    typed.current = null; // the roll changed (by the field, the buttons, a common roll): the field shows it
  }, [notation]);
  // What was pressed as the title; the character and the roll in words side by side under it.
  const heading = rollHeading({ dice, label, title, extra });

  // While shuffling, the running total follows the same keep rules as the real result.
  const shownTotal = shuffling
    ? sumKept(
        dice.groups.map((g, i) => {
          const rolls = faces[i] ?? [];
          return { rolls, kept: keptDice(rolls, effectiveKeep(g), g.sides) };
        }),
        dice.modifier,
      )
    : result?.total;

  /** Rolls again; if the field holds text that was not rolled yet (typed, then Enter was not pressed in it), that text. */
  function rollAgain() {
    const text = typed.current;
    if (text === null || text.trim() === notation.trim()) reroll();
    else if (commitField.current)
      commitField.current(); // as Enter in the field: tidied up, then rolled
    else setTypeError(rollNotation(text));
  }

  function onKeyDown(e: KeyboardEvent) {
    // Enter rolls again (or stops a shuffle) from anywhere in the popup, except on controls that handle Enter themselves
    // (the dice field rolls its own text).
    if (
      e.key !== 'Enter' ||
      e.target instanceof HTMLButtonElement ||
      e.target instanceof HTMLInputElement ||
      (e.target instanceof Element && e.target.closest('.dice-input'))
    )
      return;
    e.preventDefault();
    if (shuffling) stop();
    else rollAgain();
  }

  function setKeepMode(mode: 'all' | 'highest' | 'lowest' | 'extreme') {
    if (mode === 'all') return setGroup(active, { keep: undefined });
    const count = Math.max(2, group.count);
    setGroup(active, { count, keep: { mode, count: keep?.count ?? count - 1 } });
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
      {/* Two frames side by side: the common rolls on the left, the roller itself on the right. */}
      {/* Mounted only while open, so the popup always opens with the common rolls editor closed. */}
      {open && !simple && <CommonRollsPanel />}
      <div className="dice-roller__frame">
        <header className="dice-roller__header">
          <div>
            <h2 id="dice-roller-title">{heading.title}</h2>
            {(heading.character || heading.detail) && (
              <p className="dice-roller__label">
                {heading.character && <span className="dice-roller__character">{heading.character}</span>}
                {heading.detail && <span className="dice-roller__detail">{heading.detail}</span>}
              </p>
            )}
            {resultTarget && <p className="dice-roller__target">{resultTarget}</p>}
          </div>
          <button type="button" className="icon-button" onClick={close} title="Close">
            <Icon name="close" label="Close dice roller" />
          </button>
        </header>

        <section
          className={`dice-roller__result${natural20 ? ' dice-roller__result--natural20' : ''}${natural1 ? ' dice-roller__result--natural1' : ''}`}
          aria-busy={shuffling}
          ref={resultBox}
        >
          <ul className="dice-roller__dice" aria-label="Rolled dice">
            {dice.groups.map((g, gi) => {
              const values = shuffling ? (faces[gi] ?? []) : (result?.groups[gi]?.rolls ?? []);
              const kept = result?.groups[gi]?.kept ?? [];
              return (
                <Fragment key={`${rollId}-${gi}`}>
                  {gi > 0 && (
                    <li className="dice-roller__plus" aria-hidden="true">
                      +
                    </li>
                  )}
                  {values.map((value, i) => {
                    const dropped = !shuffling && kept[i] === false;
                    const crit = !shuffling && singleD20 && isNatural20(g.sides, value, kept[i] !== false);
                    const fumble = !shuffling && singleD20 && isNatural1(g.sides, value, kept[i] !== false);
                    const cls = shuffling
                      ? 'die die--shuffling'
                      : `die die--landed${dropped ? ' die--dropped' : ''}${crit ? ' die--natural20' : ''}${fumble ? ' die--natural1' : ''}`;
                    return (
                      <li key={i} className={cls}>
                        <DieFace sides={g.sides} value={value} />
                        <span className="dice-roller__sr">
                          d{g.sides}: {value}
                          {dropped ? ' (dropped)' : ''}
                          {crit ? ' (natural 20)' : ''}
                          {fumble ? ' (natural 1)' : ''}
                        </span>
                      </li>
                    );
                  })}
                </Fragment>
              );
            })}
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
              {shuffling ? <span aria-hidden="true">{shownTotal}</span> : shownTotal}
              {natural20 && <span className="dice-roller__sr">, natural 20</span>}
              {natural1 && <span className="dice-roller__sr">, natural 1</span>}
            </output>
          </p>
          {natural20 && (
            <p key={rollId} className="dice-roller__natural20" aria-hidden="true">
              <Icon name="star" size={16} />
              Natural 20!
            </p>
          )}
          {natural1 && (
            <p key={rollId} className="dice-roller__natural1" aria-hidden="true">
              Natural 1
            </p>
          )}
          {/* What the roll means in the campaign's game system, e.g. Draw Steel's power roll tiers. */}
          {outcome && (
            <p className="dice-roller__outcome" role="status">
              {outcome}
            </p>
          )}
        </section>

        {!simple && (
          <section className="dice-roller__controls" aria-label="Dice">
            <div className="dice-roller__text" ref={textBox}>
              <div className="dice-roller__text-row">
                <Suspense fallback={<span className="dice-roller__text-loading text-muted">{notation}</span>}>
                  <DiceInput
                    text={notation}
                    label="Roll"
                    placeholder="e.g. 2d6+3, 1d8+2d6, 4d6kh3, adv+x"
                    invalid={!!typeError}
                    describedBy={typeError ? 'dice-roller-notation-error' : undefined}
                    onChange={(text) => {
                      typed.current = text;
                      setTypeError(null);
                    }}
                    onDone={() => rollButton.current?.focus()}
                    commitRef={commitField}
                    onSubmit={(value) => setTypeError(rollNotation(value))}
                  />
                </Suspense>
                <button
                  type="button"
                  className="icon-button icon-button--small dice-roller__add"
                  title="Add dice"
                  onClick={() => state.addGroup(system.addDice)}
                  disabled={dice.groups.length >= MAX_GROUPS}
                >
                  <Icon name="plus" size={14} label="Add dice" />
                </button>
              </div>
              {typeError && (
                <p id="dice-roller-notation-error" className="dice-roller__error" role="alert">
                  {typeError}
                </p>
              )}
            </div>
            <div className="dice-roller__types" role="radiogroup" aria-label="Die type">
              {DIE_SIDES.map((sides) => (
                <button
                  key={sides}
                  type="button"
                  role="radio"
                  aria-checked={dice.groups[dice.groups.length - 1]?.sides === sides}
                  aria-label={`d${sides}`}
                  className="dice-roller__type"
                  onClick={() => setGroup(dice.groups.length - 1, { sides })}
                >
                  <DieFace sides={sides} size={36} />
                </button>
              ))}
            </div>
            <div className="dice-roller__advanced-row">
              <button
                type="button"
                className="text-button dice-roller__advanced-toggle"
                aria-expanded={showAdvanced}
                aria-controls="dice-roller-advanced"
                onClick={() => setAdvancedOpen(!showAdvanced)}
              >
                <Icon name={showAdvanced ? 'minus' : 'plus'} size={14} />
                Advanced
              </button>
              <span className="stat__inline dice-roller__count">
                <span className="text-muted">Count</span>
                <NumberField
                  label="Count"
                  value={group.count}
                  min={1}
                  max={MAX_DICE}
                  editable
                  onChange={(count) => setGroup(active, { count })}
                />
              </span>
            </div>
            {showAdvanced && (
              <div id="dice-roller-advanced" className="dice-roller__advanced">
                <div className="dice-roller__steppers">
                  <Stepper
                    label="Dice"
                    value={String(group.count)}
                    onDown={() => setGroup(active, { count: group.count - 1 })}
                    onUp={() => setGroup(active, { count: group.count + 1 })}
                    downDisabled={group.count <= 1}
                    upDisabled={group.count >= MAX_DICE}
                  />
                  <Stepper
                    label="Modifier"
                    value={formatModifier(dice.modifier)}
                    onDown={() => setModifier(dice.modifier - 1)}
                    onUp={() => setModifier(dice.modifier + 1)}
                    downDisabled={dice.modifier <= -MAX_MODIFIER}
                    upDisabled={dice.modifier >= MAX_MODIFIER}
                  />
                </div>

                <div className="dice-roller__custom">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={customDie}
                    title="Any number of sides"
                    className="dice-roller__chip dice-roller__custom-toggle"
                    onClick={() => setGroup(active, { sides: customDie ? 20 : customSides })}
                  >
                    <DieFace sides={customDie ? group.sides : customSides} size={24} />
                    Custom die
                  </button>
                  {customDie && (
                    <SidesField
                      key={`${rollId}-${group.sides}`}
                      sides={group.sides}
                      onChange={(sides) => setGroup(active, { sides })}
                    />
                  )}
                </div>
                <div className="dice-roller__keep">
                  <span className="stepper__label" id="dice-roller-keep-label">
                    Sum
                  </span>
                  <div className="dice-roller__chips" role="radiogroup" aria-labelledby="dice-roller-keep-label">
                    {(['all', 'highest', 'lowest', 'extreme'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={(keep?.mode ?? 'all') === mode}
                        className="dice-roller__chip"
                        onClick={() => setKeepMode(mode)}
                      >
                        {mode === 'all'
                          ? 'All'
                          : mode === 'highest'
                            ? 'Highest'
                            : mode === 'lowest'
                              ? 'Lowest'
                              : 'Extreme'}
                      </button>
                    ))}
                  </div>
                  {keep && (
                    <Stepper
                      label="Keep"
                      value={String(keep.count)}
                      onDown={() => setGroup(active, { keep: { ...keep, count: keep.count - 1 } })}
                      onUp={() => setGroup(active, { keep: { ...keep, count: keep.count + 1 } })}
                      downDisabled={keep.count <= 1}
                      upDisabled={keep.count >= group.count - 1}
                    />
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        <footer className="dice-roller__footer">
          <span className="dice-roller__hint text-muted">
            <kbd>Enter</kbd> {waitingForStop ? 'to stop' : 'to roll again'}
          </span>
          <button ref={rollButton} type="button" className="mana-button" onClick={waitingForStop ? stop : rollAgain}>
            <Icon name={waitingForStop ? 'stop' : 'd20'} size={16} />
            {waitingForStop ? 'Stop' : 'Roll again'}
          </button>
        </footer>

        {showHistory && !simple && history.length > 0 && (
          <details className="dice-roller__history">
            <summary>
              <Icon name="chevron-right" size={14} className="icon dice-roller__history-chevron" />
              Recent rolls
              <span className="text-muted">({history.length})</span>
            </summary>
            <ol aria-label="Recent rolls">
              {history.map((entry) => (
                <li key={entry.id}>
                  <span className="dice-roller__history-what">
                    {entry.natural20 && (
                      <Icon name="star" size={14} className="icon dice-roller__history-natural20" label="Natural 20" />
                    )}
                    {entry.natural1 && (
                      <Icon name="close" size={12} className="icon dice-roller__history-natural1" label="Natural 1" />
                    )}
                    {entry.label && <span>{entry.label}</span>}
                    <span className="text-muted">{entry.notation}</span>
                  </span>
                  <span className="dice-roller__history-detail text-muted">{entry.detail}</span>
                  <span className="dice-roller__history-total">{entry.total}</span>
                </li>
              ))}
            </ol>
            <button type="button" className="text-button" onClick={state.clearHistory}>
              Clear history
            </button>
          </details>
        )}
      </div>
    </dialog>
  );
}

/**
 * Smooth resizing: when the height of `box` changes because of what is inside it (a field that wraps onto more lines,
 * a row of rolled dice, the *Natural 20!* line appearing), it animates from the old height to the new one, so everything
 * below it slides along instead of jumping. Not with reduced motion (`--duration` is 0 then).
 */
function useSmoothHeight(box: React.RefObject<HTMLElement | null>, deps: unknown[]) {
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined' || typeof el.animate !== 'function') return;
    // The height the box has when nothing is animating.
    let settled = el.getBoundingClientRect().height;
    const observer = new ResizeObserver(() => {
      // While the animation runs the height is the animated one: nothing to learn from it.
      if (el.getAnimations().length) return;
      const after = el.getBoundingClientRect().height;
      const before = settled;
      settled = after;
      const duration = parseFloat(getComputedStyle(el).getPropertyValue('--duration')) * 2;
      if (!duration || before === after || before <= 0) return;
      const animation = el.animate(
        [
          { height: `${before}px`, overflow: 'hidden' },
          { height: `${after}px`, overflow: 'hidden' },
        ],
        { duration, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
      );
      // The content may have changed again meanwhile: the box then ends at whatever its natural height is.
      animation.addEventListener('finish', () => {
        settled = el.getBoundingClientRect().height;
      });
    });
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** Number of sides of a custom die (d1 to d1000); applied with Enter or when leaving the field. */
function SidesField({ sides, onChange }: { sides: number; onChange: (sides: number) => void }) {
  const [text, setText] = useState(String(sides));
  const value = Number(text);
  const valid = isValidSides(value);

  function apply() {
    if (valid && value !== sides) onChange(value);
  }

  return (
    <form
      className="dice-roller__sides"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      <label className="stepper__label" htmlFor="dice-roller-sides">
        Sides
      </label>
      <input
        id="dice-roller-sides"
        className="text-input"
        type="number"
        inputMode="numeric"
        min={MIN_SIDES}
        max={MAX_SIDES}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={apply}
        aria-invalid={!valid}
        aria-describedby="dice-roller-sides-hint"
      />
      <span id="dice-roller-sides-hint" className={valid ? 'text-muted' : 'dice-roller__error'}>
        {MIN_SIDES} to {MAX_SIDES}, Enter rolls
      </span>
    </form>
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
