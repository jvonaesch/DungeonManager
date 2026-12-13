import { useEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SpellList } from '../../types/spellList';
import type { CardIndex } from '../../types/cardIndex';
import { asSpellList } from '../cards/cardEdits';
import type { ParsedFile } from '../../types/dataFile';
import type { Spell } from '../../types/statSheet';
import { useDocuments } from '../documents/documentStore';
import { documentPanels, useWorkspace, type DocumentParams } from '../workspace/workspaceStore';
import { useSpellLibrary } from '../library/spellLibrary';
import { linkedFiles, makeLookup, resolveSpell, type SpellLookup } from './spellLinks';

/** The spells of a document as a spell list: a Spell List file, or the spell cards of a Card Index file. */
function spellListOf(parsed: ParsedFile | undefined): SpellList | undefined {
  if (parsed?.status !== 'valid') return undefined;
  if (parsed.type === 'spellList') return parsed.data as SpellList;
  if (parsed.type === 'cardIndex') return asSpellList(parsed.data as CardIndex);
  return undefined;
}

/**
 * The data that spell links point at: the Spell List files that `spells` link to (loaded as documents, like the stat
 * sheets of an initiative, so they follow edits and outside changes) and the campaign library. Files loaded for
 * this are unloaded again when no tab shows them. See docs/ui/Spell Links.md
 */
export function useSpellLookup(spells: readonly Pick<Spell, 'link'>[]): SpellLookup {
  const own = linkedFiles(spells);
  // A list spell may link on to the library only, but files can chain: also follow the links of the loaded lists.
  const key = own.slice().sort().join('\n');
  const direct = useMemo(() => (key ? key.split('\n') : []), [key]);
  const docs = useDocuments(useShallow((s) => direct.map((p) => s.docs[p])));
  const chained = useMemo(() => {
    const more = docs.flatMap((d) => linkedFiles(spellListOf(d?.parsed)?.spells ?? []));
    return [...new Set(more.filter((p) => !direct.includes(p)))].sort();
  }, [docs, direct]);
  const chainedKey = chained.join('\n');
  const all = useMemo(() => [...direct, ...(chainedKey ? chainedKey.split('\n') : [])], [direct, chainedKey]);
  const parsed = useDocuments(useShallow((s) => all.map((p) => s.docs[p])));
  const library = useSpellLibrary((s) => s.campaign);
  const global = useSpellLibrary((s) => s.global);

  const missing = all.filter((_, i) => !parsed[i]).join('\n');
  useEffect(() => {
    if (!missing) return;
    const { load } = useDocuments.getState();
    for (const path of missing.split('\n')) void load(path);
  }, [missing]);

  const used = useRef(all);
  useEffect(() => {
    used.current = all;
  }, [all]);
  useEffect(
    () => () => {
      const shown = new Set(
        documentPanels(useWorkspace.getState().api).map((p) => (p.params as unknown as DocumentParams).path),
      );
      for (const path of used.current) if (!shown.has(path)) void useDocuments.getState().unload(path);
    },
    [],
  );

  return useMemo(() => {
    const files: Record<string, SpellList | undefined> = {};
    all.forEach((path, i) => {
      const list = spellListOf(parsed[i]?.parsed);
      if (list) files[path] = list;
    });
    return makeLookup(files, library, global);
  }, [all, parsed, library, global]);
}

/** `spells` with the content of synced links applied. */
export function useResolvedSpells<T extends Pick<Spell, 'name' | 'level' | 'link'>>(spells: readonly T[]): T[] {
  const lookup = useSpellLookup(spells);
  return useMemo(() => spells.map((s) => resolveSpell(s, lookup)), [spells, lookup]);
}
