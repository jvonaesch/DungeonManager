import type { MenuEntry } from '../../app/menu/menuStore';
import type { Spell } from '../../types/statSheet';
import { openSpellLibrary } from '../library/libraryPicker';
import { useSpellLibrary, type LibrarySpell } from '../library/spellLibrary';
import type { LibraryScope } from '../library/libraryStore';
import { openLinkSource } from '../library/LinkedName';
import { sameNameEntries } from '../library/sameNameLinks';
import {
  LINKED_FIELDS,
  globalLink,
  libraryLink,
  linkWhere,
  setSync,
  unlinkSpell,
  type SpellLookup,
} from './spellLinks';

/** The linked content of a library spell, as the fields of a spell. */
function contentOf(entry: Record<string, unknown>): Partial<Spell> {
  return Object.fromEntries(LINKED_FIELDS.filter((f) => entry[f] !== undefined).map((f) => [f, entry[f]]));
}

/**
 * The link options in the menu of a spell: for a linked spell whether it updates from its source, opening the source and
 * unlinking; for any other spell linking it to a spell of the campaign library. `apply` stores the changed spell.
 * See docs/ui/Spell Links.md
 */
/** Whether two names differ (ignoring case): only then the menu names the source. */
const differs = (a: string, b: string) => a.trim().toLocaleLowerCase() !== b.trim().toLocaleLowerCase();

export function spellLinkItems<T extends Pick<Spell, 'name' | 'level' | 'link'>>(
  spell: T,
  lookup: SpellLookup,
  apply: (next: T) => void,
): MenuEntry[] {
  const link = spell.link;
  const linkTo = (entry: LibrarySpell, scope: LibraryScope) => {
    // The link follows the spell by name, in the library it was picked from (the global one is the top).
    const base = Object.fromEntries(LINKED_FIELDS.map((f) => [f, undefined]));
    const link = scope === 'global' ? globalLink(entry.name) : libraryLink(entry.name);
    apply({ ...spell, ...base, ...contentOf(entry), link } as T);
  };
  if (!link)
    return [
      ...sameNameEntries(spell.name, useSpellLibrary, linkTo),
      { label: 'Link to library spell…', icon: 'link', onSelect: () => openSpellLibrary(linkTo) },
    ];
  const where = linkWhere(link);
  const target = link.global ?? link.library ?? '';
  // Everything about the link sits in one submenu named after what the spell is linked to.
  return [
    {
      label: link.file
        ? `Linked to "${spell.name}" (spell card)`
        : `Linked to ${where}${differs(target, spell.name) ? ` (${target})` : ''}`,
      icon: 'link',
      submenu: [
        {
          label: link.sync ? `Updates from the ${where}` : `Keeps its own copy (${where} link)`,
          icon: link.sync ? 'check' : 'link',
          onSelect: () => apply(setSync(spell, !link.sync, lookup)),
        },
        {
          label: link.file ? 'Open card index' : 'Open library entry',
          icon: link.file ? ('cards' as const) : ('book' as const),
          onSelect: () => openLinkSource(link, 'spells'),
        },
        { label: 'Unlink', icon: 'link', onSelect: () => apply(unlinkSpell(spell, lookup)) },
      ],
    },
  ];
}
