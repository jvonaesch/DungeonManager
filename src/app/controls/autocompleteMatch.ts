export interface AutocompleteOption {
  value: string;
  /** Shown next to the value and searched too (e.g. a stat sheet's name next to its path). */
  label?: string;
}

/** At most this many suggestions are listed. */
const MAX = 8;

/** The options that contain the typed text in their value or label (case ignored), those starting with it first. */
export function matchOptions(options: readonly AutocompleteOption[], text: string): AutocompleteOption[] {
  const typed = text.trim().toLocaleLowerCase();
  if (!typed) return options.slice(0, MAX);
  const hits = options.filter(
    (o) => o.value.toLocaleLowerCase().includes(typed) || o.label?.toLocaleLowerCase().includes(typed),
  );
  const starts = (o: AutocompleteOption) =>
    o.value.toLocaleLowerCase().startsWith(typed) || !!o.label?.toLocaleLowerCase().startsWith(typed);
  return [...hits.filter(starts), ...hits.filter((o) => !starts(o))]
    .filter((o) => o.value.toLocaleLowerCase() !== typed)
    .slice(0, MAX);
}
