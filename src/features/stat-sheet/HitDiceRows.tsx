import { dice } from '../dice/dice';
import { parseNotation } from '../dice/notation';
import type { StatSheet } from '../../types/statSheet';
import { modifierOf } from './abilities';
import { AddButton, NumberField, RemoveButton, Rollable, TextField } from './fields';
import { hitDicePool, withHitDiceRows, type HitDieSize } from './hitDice';

const SIZES = [6, 8, 10, 12, 4, 20];

/**
 * The hit dice of a character as rows of `left / total d size`. View mode: the dice left are a number field, the
 * total plain text and the die a roll button (1d size plus the Constitution modifier). Edit mode: left and total have
 * arrows, the size is a number field, rows can be removed and added. See docs/ui/Stat Sheet View.md#Hit dice
 */
export function HitDiceRows({
  sheet,
  who,
  edit,
  live,
  set,
}: {
  sheet: StatSheet;
  who: string;
  edit: boolean;
  live: boolean;
  set: (patch: Partial<StatSheet>) => void;
}) {
  const hitDice = sheet.hitDice?.trim() ?? '';
  // Text that is no dice notation can't be shown as rows: edit it as text.
  if (hitDice && !parseNotation(hitDice).ok) {
    return edit ? (
      <TextField
        label="Hit dice"
        value={sheet.hitDice ?? ''}
        invalid
        onChange={(text) => set({ hitDice: text || undefined })}
        editable
        className="sheet__short-input"
      />
    ) : (
      <span className="text-muted">{hitDice}</span>
    );
  }
  const rows = hitDicePool(sheet);
  const con = modifierOf(sheet, 'con');
  const write = (next: HitDieSize[]) => set(withHitDiceRows(next));
  const change = (i: number, patch: Partial<HitDieSize>) =>
    write(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const addRow = () => {
    const sides = SIZES.find((s) => !rows.some((r) => r.sides === s)) ?? 8;
    write([...rows, { sides, total: 1, left: 1 }]);
  };

  return (
    <div className="hit-dice">
      {rows.length === 0 && !edit && <span className="text-muted">—</span>}
      {rows.map((row, i) => (
        <div key={i} className="hit-dice__row">
          <NumberField
            label={`d${row.sides} hit dice left`}
            value={row.left}
            min={0}
            max={row.total}
            editable={live}
            onChange={(left) => change(i, { left })}
          />
          <span className="text-muted">/</span>
          {edit ? (
            <NumberField
              label={`d${row.sides} hit dice maximum`}
              value={row.total}
              min={1}
              max={99}
              editable
              // The dice used stay the same: more dice at the top means more left.
              onChange={(total) => change(i, { total, left: Math.max(0, total - (row.total - row.left)) })}
            />
          ) : (
            <span className="num-value">{row.total}</span>
          )}
          {edit ? (
            <>
              <span className="text-muted">d</span>
              <NumberField
                label={`Hit die size of row ${i + 1}`}
                value={row.sides}
                min={2}
                max={1000}
                arrows={false}
                deferred
                editable
                onChange={(sides) => change(i, { sides })}
              />
              <RemoveButton
                label={`Remove d${row.sides} hit dice`}
                onClick={() => write(rows.filter((_, j) => j !== i))}
              />
            </>
          ) : (
            <Rollable dice={dice(1, row.sides, con)} label={`${who} · Hit die`} name={`d${row.sides} hit die`}>
              d{row.sides}
            </Rollable>
          )}
        </div>
      ))}
      {edit && <AddButton onClick={addRow}>Add hit dice</AddButton>}
    </div>
  );
}
