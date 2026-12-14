import { serializeDataFile } from '../../types/dataFile';
import type { CardIndex } from '../../types/cardIndex';
import type { ListedSpell, SpellList } from '../../types/spellList';
import type { Spell, SpellLink } from '../../types/statSheet';
import { updateCard } from '../cards/cardEdits';
import { useDocuments } from '../documents/documentStore';
import { useSpellLibrary, type LibrarySpell } from '../library/spellLibrary';
import { effectiveLink, linkSource, type SpellLookup } from './spellLinks';
import { updateSpell } from './spellListEdits';

/**
 * Editing a synced spell edits its source: the spell shows the content of the spell it follows, so a change made on
 * the spell is written to that source (the global or campaign library, or a spell of another file), where it changes
 * the spell for everyone who follows it. See docs/ui/Spell Links.md#Editing a linked spell
 */
export type SpellSource =
  { kind: 'library'; scope: 'global' | 'campaign'; name: string } | { kind: 'list'; file: string; id: string };

const MAX_CHAIN = 5;

/** The spell that holds the content `spell` shows: the end of its chain of synced links. */
export function sourceOf(spell: Pick<Spell, 'link'>, lookup: SpellLookup): SpellSource | undefined {
  let link: SpellLink | undefined = spell.link;
  for (let depth = 0; link?.sync && depth < MAX_CHAIN; depth++) {
    link = effectiveLink(link, lookup);
    const found = linkSource(link, lookup) as (LibrarySpell & { link?: SpellLink }) | ListedSpell | undefined;
    if (!found) return undefined;
    const next: SpellLink | undefined = (found as { link?: SpellLink }).link;
    if (next?.sync) {
      link = next;
      continue;
    }
    if (link.file && link.spell) return { kind: 'list', file: link.file, id: link.spell };
    if (link.library) return { kind: 'library', scope: 'campaign', name: link.library };
    if (link.global) return { kind: 'library', scope: 'global', name: link.global };
    return undefined;
  }
  return undefined;
}

/** What the banner on a card says is being edited, e.g. `the global library`. */
export function describeSource(source: SpellSource): string {
  if (source.kind === 'list') return `the spell list ${source.file}`;
  return source.scope === 'global' ? 'the global library' : 'the campaign library';
}

/** Whether the spell's name can be changed through its source: links to a library spell follow it by name. */
export const nameEditable = (source: SpellSource) => source.kind === 'list';

/** Writes a change of a spell's fields to its source. */
export async function writeSource(source: SpellSource, patch: Partial<ListedSpell>): Promise<void> {
  if (source.kind === 'library') {
    const { name: _name, id: _id, link: _link, ...fields } = patch;
    void _name;
    void _id;
    void _link;
    const store = useSpellLibrary.getState();
    const entry = (source.scope === 'global' ? store.global : store.campaign).find(
      (s) => s.name.trim().toLocaleLowerCase() === source.name.trim().toLocaleLowerCase(),
    );
    if (entry) await store.update(source.scope, entry.name, { ...entry, ...fields } as LibrarySpell);
    return;
  }
  const docs = useDocuments.getState();
  if (!docs.docs[source.file]) await docs.load(source.file);
  const doc = useDocuments.getState().docs[source.file];
  if (doc?.parsed.status !== 'valid') return;
  if (doc.parsed.type === 'spellList') {
    const next = updateSpell(doc.parsed.data as SpellList, source.id, patch);
    useDocuments.getState().setText(source.file, serializeDataFile(next));
  } else if (doc.parsed.type === 'cardIndex') {
    const next = updateCard(doc.parsed.data as CardIndex, source.id, patch as never);
    useDocuments.getState().setText(source.file, serializeDataFile(next));
  }
}
