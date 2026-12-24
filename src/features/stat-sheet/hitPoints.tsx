import type { ReactNode } from 'react';
import { NumberField } from './fields';

/**
 * The hit point controls shared by the stat sheet and the initiative and party cards: current / maximum / temporary
 * fields and the bar under them. See docs/ui/Stat Sheet View.md#Hit points and docs/ui/Initiative View.md
 */

export interface HitPointValues {
  current: number;
  max: number;
  temp: number;
}

/** The accessible names of the three fields (they differ: "Current stamina", "Goblin current hit points"). */
export interface HitPointLabels {
  current: string;
  maximum: string;
  temporary: string;
}

/** Current / max and temp as number fields. */
export function HitPointsFields({
  hp,
  labels,
  currentEditable,
  maxEditable,
  tempEditable,
  showTemp = true,
  deferred = false,
  icon,
  tempTitle,
  state,
  onChange,
}: {
  hp: HitPointValues;
  labels: HitPointLabels;
  currentEditable: boolean;
  maxEditable: boolean;
  tempEditable: boolean;
  /** Hides the temp field (initiative cards show it only while it is in use or editable). */
  showTemp?: boolean;
  /**
   * Typing only changes the current field on Enter or when leaving it: damage has side effects (concentration check,
   * death saves) that must not see the digits typed on the way, e.g. the 4 of 43.
   */
  deferred?: boolean;
  /** Shown before the numbers (initiative cards have a heart). */
  icon?: ReactNode;
  tempTitle?: string;
  /** A state the game system names, e.g. Draw Steel's Winded or Dying. */
  state?: string | null;
  onChange: (hp: HitPointValues) => void;
}) {
  return (
    <span className="hp">
      {icon}
      <NumberField
        label={labels.current}
        value={hp.current}
        min={-999}
        max={9999}
        editable={currentEditable}
        className="hp__current"
        deferred={deferred}
        onChange={(current) => onChange({ ...hp, current })}
      />
      <span className="text-muted">/</span>
      <NumberField
        label={labels.maximum}
        value={hp.max}
        min={0}
        editable={maxEditable}
        onChange={(max) => onChange({ ...hp, max })}
      />
      {showTemp && (
        <span className="hp__temp" title={tempTitle}>
          <span className="text-muted">Temp</span>
          <NumberField
            label={labels.temporary}
            value={hp.temp}
            min={0}
            editable={tempEditable}
            onChange={(temp) => onChange({ ...hp, temp })}
          />
        </span>
      )}
      {state && <span className="hp__state">{state}</span>}
    </span>
  );
}

/** The bar: how much of the maximum is left (the danger colour at 0 or below, or inside a downed initiative card). */
export function HitPointsBar({ hp, block = false }: { hp: HitPointValues; block?: boolean }) {
  const ratio = hp.max > 0 ? Math.max(0, Math.min(1, hp.current / hp.max)) : 0;
  return (
    <span
      className={`hp-bar${hp.current <= 0 ? ' hp-bar--down' : ''}${block ? ' hp-bar--block' : ''}`}
      aria-hidden="true"
    >
      <span className="hp-bar__fill" style={{ width: `${ratio * 100}%` }} />
    </span>
  );
}
