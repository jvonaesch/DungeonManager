/**
 * Fuzzy matching for the command palette. See docs/ui/Command Palette.md#Search
 *
 * The query's letters must appear in the text in order (case-insensitive, spaces ignored). Returns null when they
 * do not, otherwise a score where higher is better: consecutive letters and letters at the start of a word count more,
 * and a shorter text wins a tie.
 */
export function fuzzyScore(query: string, text: string): number | null {
  const q = query.toLowerCase().replace(/\s+/g, '');
  if (!q) return 0;
  const t = text.toLowerCase();
  let score = 0;
  let from = 0;
  let previous = -2;
  for (const ch of q) {
    const at = t.indexOf(ch, from);
    if (at < 0) return null;
    score += 1;
    if (at === previous + 1) score += 3;
    if (at === 0 || /[\s\-_/.:]/.test(t[at - 1])) score += 2;
    previous = at;
    from = at + 1;
  }
  return score - t.length / 1000;
}

/** Items that match the query, best first (the original order for an empty query and for equal scores). */
export function fuzzyFilter<T>(query: string, items: T[], text: (item: T) => string): T[] {
  return items
    .map((item, index) => ({ item, index, score: fuzzyScore(query, text(item)) }))
    .filter((r): r is { item: T; index: number; score: number } => r.score !== null)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.item);
}
