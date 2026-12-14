import { SPELL_DETAIL_KEYS, type LibrarySpell } from '../library/spellLibrary';
import type { Spell, SpellLink } from '../../types/statSheet';
import type { ListedSpell, SpellList } from '../../types/spellList';

/**
 * Spell links: a spell can stand for a spell of the global library, of the campaign library or of a spell list (or
 * card index). The links form a hierarchy (global library, then campaign library, then the spell lists, then the
 * spells of a character): a spell with `link.sync` shows the content of its
 * source, which may itself be linked on. These functions are plain data code; `useSpellLookup.ts` supplies the data.
 * See docs/ui/Spell Links.md
 */

/** The fields a link copies from its source (everything but the spell's own state: id, prepared, link). */
export const LINKED_FIELDS = ['name', 'level', 'description', 'damage', ...SPELL_DETAIL_KEYS, 'concentration'] as const;

/** Looks up what a link points at; undefined when it is missing (or not loaded yet). */
export interface SpellLookup {
  /** A spell of the global library (the top of the hierarchy). */
  global: (name: string) => LibrarySpell | undefined;
  library: (name: string) => LibrarySpell | undefined;
  list: (file: string, id: string) => ListedSpell | undefined;
}

const key = (name: string) => name.trim().toLocaleLowerCase();

/**
 * The link that is followed: a link to a list spell that also names a library spell (see `libraryFallback`) falls back
 * to the library spell while the list or its spell is missing. See docs/ui/Library Links.md#Fallback to the library
 */
export function effectiveLink(link: SpellLink, lookup: SpellLookup): SpellLink {
  if (link.file && link.spell && (link.global || link.library) && !lookup.list(link.file, link.spell)) {
    const { file: _file, spell: _spell, ...rest } = link;
    void _file;
    void _spell;
    return rest;
  }
  return link;
}

/** The spell a link points at, without following its own link. */
export function linkSource(link: SpellLink, lookup: SpellLookup): (LibrarySpell | ListedSpell) | undefined {
  link = effectiveLink(link, lookup);
  if (link.file && link.spell) return lookup.list(link.file, link.spell);
  if (link.library) return lookup.library(link.library);
  if (link.global) return lookup.global(link.global);
  return undefined;
}

/** A string that stands for what a link points at, to tell links apart (and to detect cycles). */
export const linkKey = (link: SpellLink) =>
  link.file && link.spell
    ? `${link.file}\n${link.spell}`
    : link.global
      ? `global\n${key(link.global)}`
      : `lib\n${key(link.library ?? '')}`;

/** `spell` with the content of its source: its own fields stay when it is not synced or the source is missing. */
export function resolveSpell<T extends Pick<Spell, 'name' | 'level' | 'link'>>(
  spell: T,
  lookup: SpellLookup,
  seen: string[] = [],
): T {
  const link = spell.link;
  if (!link?.sync) return spell;
  const id = linkKey(link);
  if (seen.includes(id) || seen.length > 4) return spell;
  const found = linkSource(link, lookup);
  if (!found) return spell;
  const source = resolveSpell(found as T, lookup, [...seen, id]);
  const merged = { ...spell } as Record<string, unknown>;
  for (const field of LINKED_FIELDS) {
    const value = (source as Record<string, unknown>)[field];
    if (value === undefined) delete merged[field];
    else merged[field] = value;
  }
  return merged as T;
}

/** Whether the link is set and keeps the spell up to date. */
export const isSynced = (spell: Pick<Spell, 'link'>) => !!spell.link?.sync;

/** A link to a spell of a spell list file. */
export const listLink = (file: string, spell: string, sync = true): SpellLink => ({
  file,
  spell,
  ...(sync ? { sync } : {}),
});

/** A link to a spell of the campaign library. */
export const libraryLink = (name: string, sync = true): SpellLink => ({ library: name, ...(sync ? { sync } : {}) });

/** A link to a spell of the global library. */
export const globalLink = (name: string, sync = true): SpellLink => ({ global: name, ...(sync ? { sync } : {}) });

/** What a link points at, for messages: `global library`, `campaign library` or `spell list`. */
export const linkWhere = (link: SpellLink) =>
  link.global ? 'global library' : link.file ? 'spell list' : 'campaign library';

/** `spell` linked to a source (see `resolveSpell`); a synced link takes over the source's content right away. */
export function withLink<T extends Pick<Spell, 'name' | 'level' | 'link'>>(
  spell: T,
  link: SpellLink,
  lookup: SpellLookup,
): T {
  return resolveSpell({ ...spell, link }, lookup);
}

/** Changes whether a linked spell follows its source: switching it off keeps what is shown as the spell's own copy. */
export function setSync<T extends Pick<Spell, 'name' | 'level' | 'link'>>(
  spell: T,
  sync: boolean,
  lookup: SpellLookup,
): T {
  if (!spell.link) return spell;
  if (sync) return resolveSpell({ ...spell, link: { ...spell.link, sync: true } }, lookup);
  const baked = resolveSpell(spell, lookup);
  const link = { ...spell.link };
  delete link.sync;
  return { ...baked, link };
}

/** `spell` without its link, keeping the content it shows now. */
export function unlinkSpell<T extends Pick<Spell, 'name' | 'level' | 'link'>>(spell: T, lookup: SpellLookup): T {
  const baked = { ...resolveSpell(spell, lookup) };
  delete baked.link;
  return baked;
}

/** A lookup over a spell list file by path and the campaign library. */
export function makeLookup(
  files: Record<string, SpellList | undefined>,
  library: readonly LibrarySpell[],
  global: readonly LibrarySpell[] = [],
): SpellLookup {
  return {
    global: (name) => global.find((s) => key(s.name) === key(name)),
    library: (name) => library.find((s) => key(s.name) === key(name)),
    list: (file, id) => files[file]?.spells.find((s) => s.id === id),
  };
}

/** Paths of the spell list files the links of `spells` point at. */
export function linkedFiles(spells: readonly Pick<Spell, 'link'>[]): string[] {
  return [...new Set(spells.flatMap((s) => (s.link?.file && s.link.spell ? [s.link.file] : [])))];
}
