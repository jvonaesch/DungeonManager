/**
 * The "Concentrating on <spell>" line under a party or initiative card while it concentrates, with *End* while the
 * values can be changed. Shared by the party and initiative views.
 * See docs/ui/Initiative View.md#Concentration
 */
export function ConcentrationLine({
  name,
  concentration,
  live,
  onEnd,
}: {
  name: string;
  concentration: string;
  live: boolean;
  onEnd: () => void;
}) {
  return (
    <p className="concentration-line">
      <span className="spell__conc-dot concentration-line__dot" aria-hidden="true" />
      <span>
        Concentrating on <strong>{concentration}</strong>
      </span>
      {live && (
        <button
          type="button"
          className="text-button"
          aria-label={`End ${name}'s concentration on ${concentration}`}
          onClick={onEnd}
        >
          End
        </button>
      )}
    </p>
  );
}
