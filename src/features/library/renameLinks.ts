/**
 * Library links of stat sheet features, spells and items and of the cards of a card index name their library entry
 * (`link.library` for the campaign library, `link.global` for the global one). When an entry is renamed, the links
 * that name it follow. See docs/ui/Library Links.md#Renaming
 */

export interface LinkRename {
  /** `feature`, `spell` or `item`; other kinds are not linked by name this way. */
  noun: string;
  scope: 'campaign' | 'global';
  from: string;
  to: string;
}

/** What the list under a property holds, for entries that have no `kind` of their own. */
const LIST_NOUNS: Record<string, string> = { features: 'feature', spells: 'spell', equipment: 'item', items: 'item' };
const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** `value` with the links that name the renamed entry pointed at its new name, or null when none does. */
export function renameLibraryLinks(value: unknown, rename: LinkRename): unknown {
  if (!['feature', 'spell', 'item'].includes(rename.noun)) return null;
  const key = rename.scope === 'global' ? 'global' : 'library';
  let changed = false;
  const walk = (v: unknown, noun?: string): unknown => {
    if (Array.isArray(v)) return v.map((x) => walk(x, noun));
    if (!v || typeof v !== 'object') return v;
    const obj = v as Record<string, unknown>;
    const own = typeof obj.kind === 'string' && ['feature', 'spell', 'item'].includes(obj.kind) ? obj.kind : noun;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(obj)) {
      if (k === 'link' && own === rename.noun && x && typeof x === 'object' && !Array.isArray(x)) {
        const link = x as Record<string, unknown>;
        if (typeof link[key] === 'string' && same(link[key], rename.from)) {
          changed = true;
          out[k] = { ...link, [key]: rename.to };
          continue;
        }
      }
      out[k] = walk(x, LIST_NOUNS[k] ?? own);
    }
    return out;
  };
  const next = walk(value);
  return changed ? next : null;
}
