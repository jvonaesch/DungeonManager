/**
 * Rounds left of a status effect inside its chip: a small field while playing (empty, shown as ∞, means no duration),
 * plain text otherwise. Shared by the stat sheet, the party and the initiative. See docs/ui/Status Effect Durations.md
 */
export function EffectRoundsField({
  name,
  left,
  editable,
  onChange,
}: {
  /** Owner and effect, e.g. "Wolf Bless", for the field's label. */
  name: string;
  left: number | null;
  editable: boolean;
  onChange: (rounds: number | null) => void;
}) {
  if (!editable)
    return left === null ? null : (
      <span className="tag__rounds text-muted">{left === 0 ? 'expired' : `${left} rnd`}</span>
    );
  return (
    <>
      <input
        className="tag__rounds-input"
        inputMode="numeric"
        aria-label={`${name} rounds left`}
        title="Rounds left (empty: no duration)"
        placeholder="∞"
        value={left ?? ''}
        onChange={(e) => {
          const text = e.target.value.trim();
          if (text === '') onChange(null);
          else if (/^\d{1,4}$/.test(text)) onChange(Number(text));
        }}
      />
      {left === 0 && <span className="tag__expired">expired</span>}
    </>
  );
}
