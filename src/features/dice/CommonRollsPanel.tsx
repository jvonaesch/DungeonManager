import { useState } from 'react';
import { Icon } from '../../icons/Icon';
import { useCampaign } from '../campaign/campaignStore';
import {
  DEFAULT_COMMON_ROLLS,
  MAX_COMMON_ROLLS,
  MAX_LABEL_LENGTH,
  useCommonRolls,
  toCommonRoll,
  validateCommonRoll,
  type CommonRoll,
} from './commonRolls';
import { useRoller } from './rollerStore';

/**
 * Side panel of the dice roller with one-click rolls (Advantage, Disadvantage, …) and an editor
 * for the list, which is saved per campaign. See docs/ui/Dice Roller.md#Common rolls
 */
export function CommonRollsPanel() {
  const rolls = useCommonRolls((s) => s.rolls);
  const error = useCommonRolls((s) => s.error);
  const rollCommon = useRoller((s) => s.rollCommon);
  const [draft, setDraft] = useState<CommonRoll[] | null>(null);

  if (draft) return <CommonRollsEditor draft={draft} setDraft={setDraft} />;

  return (
    <aside className="common-rolls" aria-labelledby="common-rolls-title">
      <header className="common-rolls__header">
        <h3 id="common-rolls-title">Common rolls</h3>
        <button
          type="button"
          className="icon-button icon-button--small"
          onClick={() => setDraft(rolls.map((r) => ({ ...r })))}
          title="Edit common rolls"
        >
          <Icon name="pencil" size={16} label="Edit common rolls" />
        </button>
      </header>
      {rolls.length === 0 ? (
        <p className="common-rolls__empty text-muted">No common rolls. Use the pencil to add some.</p>
      ) : (
        <ul className="common-rolls__list">
          {rolls.map((r, i) => (
            <li key={i}>
              {/* Only the name is shown; the notation is in the tooltip and the editor. */}
              <button
                type="button"
                className="common-rolls__roll"
                onClick={() => rollCommon(r.notation, r.label, r.keepName)}
                title={r.keepName ? `${r.notation} (keeps the name of the roll before)` : r.notation}
              >
                <span className="common-rolls__label">{r.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="dice-roller__error" role="alert">
          {error}
        </p>
      )}
    </aside>
  );
}

function CommonRollsEditor({
  draft,
  setDraft,
}: {
  draft: CommonRoll[];
  setDraft: (draft: CommonRoll[] | null) => void;
}) {
  const save = useCommonRolls((s) => s.save);
  const hasCampaign = useCampaign((s) => !!s.fs);
  const [showErrors, setShowErrors] = useState(false);
  const errors = draft.map(validateCommonRoll);

  const update = (index: number, patch: Partial<CommonRoll>) =>
    setDraft(draft.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const move = (index: number, by: number) => {
    const next = [...draft];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    setDraft(next);
  };

  async function onSave() {
    if (errors.some(Boolean)) return setShowErrors(true);
    const rolls = draft.map(toCommonRoll);
    if (await save(rolls)) setDraft(null);
  }

  return (
    <aside className="common-rolls common-rolls--editing" aria-labelledby="common-rolls-title">
      <header className="common-rolls__header">
        <h3 id="common-rolls-title">Edit common rolls</h3>
      </header>
      <p className="common-rolls__hint text-muted">
        {hasCampaign ? 'Saved with this campaign.' : 'Saved in this browser until a campaign is open.'} Each roll is
        dice notation, e.g. <code>8d6</code> or <code>2d20kh1 + x</code> (<code>x</code> keeps the modifier of the
        previous roll). <em>Keep previous name</em> adds the roll's name to the caption of the roll before (e.g. “Aria ·
        Stealth · Advantage”); otherwise the name becomes the title.
      </p>
      <ol className="common-rolls__edit-list">
        {draft.map((r, i) => {
          const error = showErrors ? errors[i] : null;
          return (
            <li key={i} className="common-rolls__edit-row">
              <input
                className="text-input"
                value={r.label}
                maxLength={MAX_LABEL_LENGTH}
                onChange={(e) => update(i, { label: e.target.value })}
                aria-label={`Name of roll ${i + 1}`}
                placeholder="Roll name"
                aria-invalid={!!error}
              />
              <input
                className="text-input common-rolls__notation-input"
                value={r.notation}
                onChange={(e) => update(i, { notation: e.target.value })}
                aria-label={`Notation of roll ${i + 1}`}
                placeholder="e.g. 2d6+3"
                spellCheck={false}
                autoComplete="off"
                aria-invalid={!!error}
                aria-describedby={error ? `common-roll-error-${i}` : undefined}
              />
              <label
                className="common-rolls__keep-name"
                title="Keep the name of the roll before and add this one to it"
              >
                <input
                  type="checkbox"
                  checked={!!r.keepName}
                  onChange={(e) => update(i, { keepName: e.target.checked || undefined })}
                  aria-label={`Roll ${i + 1} keeps the name of the previous roll`}
                />
                Keep previous name
              </label>
              <span className="common-rolls__row-actions">
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  title="Move up"
                >
                  <Icon name="chevron-up" size={16} label={`Move roll ${i + 1} up`} />
                </button>
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  onClick={() => move(i, 1)}
                  disabled={i === draft.length - 1}
                  title="Move down"
                >
                  <Icon name="chevron-down" size={16} label={`Move roll ${i + 1} down`} />
                </button>
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  onClick={() => setDraft(draft.filter((_, j) => j !== i))}
                  title="Remove"
                >
                  <Icon name="trash" size={16} label={`Remove roll ${i + 1}`} />
                </button>
              </span>
              {error && (
                <p id={`common-roll-error-${i}`} className="dice-roller__error common-rolls__row-error">
                  {error}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <div className="common-rolls__edit-actions">
        <button
          type="button"
          className="text-button"
          onClick={() => setDraft([...draft, { label: '', notation: '' }])}
          disabled={draft.length >= MAX_COMMON_ROLLS}
        >
          <Icon name="plus" size={14} />
          Add roll
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => setDraft(DEFAULT_COMMON_ROLLS.map((r) => ({ ...r })))}
        >
          Reset to defaults
        </button>
      </div>
      <div className="common-rolls__edit-footer">
        <button type="button" className="text-button" onClick={() => setDraft(null)}>
          Cancel
        </button>
        <button type="button" className="mana-button" onClick={() => void onSave()}>
          <Icon name="check" size={16} />
          Save
        </button>
      </div>
    </aside>
  );
}
