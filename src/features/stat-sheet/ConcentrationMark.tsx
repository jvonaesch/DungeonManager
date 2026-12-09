/**
 * The "Concentrate" button of a concentration spell (a dot and the word). Pressing it (view mode, writable) concentrates on the spell, replacing
 * the spell concentrated on so far; pressing it again ends concentration. Used on stat sheets and in the party spell list.
 */
export function ConcentrationMark({
  spell,
  active,
  editable,
  onChange,
}: {
  spell: string;
  active: boolean;
  editable: boolean;
  onChange: (concentration: string | null) => void;
}) {
  const className = `spell__conc${active ? ' spell__conc--active' : ''}`;
  const dot = <span className="spell__conc-dot" aria-hidden="true" />;
  if (!editable)
    return (
      <span className={className} title={active ? `Concentrating on ${spell}` : 'Needs concentration'}>
        {dot}
        {active ? 'Concentrating' : 'Concentration'}
      </span>
    );
  return (
    <button
      type="button"
      className={className}
      aria-pressed={active}
      aria-label={active ? `End concentration on ${spell}` : `Concentrate on ${spell}`}
      title={active ? `Concentrating on ${spell} (click to end)` : `Concentrate on ${spell}`}
      onClick={() => onChange(active ? null : spell)}
    >
      {dot}
      {active ? 'Concentrating' : 'Concentrate'}
    </button>
  );
}
